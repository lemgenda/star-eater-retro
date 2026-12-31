/** Storage for role-targeted announcements and direct staff-to-player messages. */
import * as z from 'zod';
import { DAY_MS } from '../../../../shared/durations.ts';
import {
  MESSAGE_LIST_MAX,
  MESSAGE_RETENTION_DAYS,
  TARGET_MATCHES,
  announcementMatches,
  inboxResponseSchema,
  staffMessageListSchema,
  type CreateMessage,
  type InboxResponse,
  type StaffMessageList,
  type TargetMatch,
} from '../../../../shared/messages-contract.ts';
import { GIVEN_RANKS, type GivenRank } from '../../../../shared/pilot-rank.ts';
import { ROLES, type Role } from '../../../../shared/roles.ts';
import type { SqlDatabase } from '../env.ts';

const roleSchema = z.enum(ROLES);
const rankSchema = z.enum(GIVEN_RANKS);
const matchSchema = z.enum(TARGET_MATCHES);

const inboxRowSchema = z.object({
  id: z.string(),
  kind: z.enum(['announcement', 'direct']),
  target_roles: z.string().nullable(),
  target_ranks: z.string().nullable(),
  target_match: matchSchema,
  title_en: z.string(),
  body_en: z.string(),
  title_hr: z.string(),
  body_hr: z.string(),
  pinned: z.number().int(),
  read_at: z.number().int().nullable(),
  created_at: z.number().int(),
  expires_at: z.number().int().nullable(),
});

const staffRowSchema = z.object({
  id: z.string(),
  kind: z.enum(['announcement', 'direct']),
  target_roles: z.string().nullable(),
  target_ranks: z.string().nullable(),
  target_match: matchSchema,
  recipient_id: z.string().nullable(),
  recipient_name: z.string().nullable(),
  title_en: z.string(),
  body_en: z.string(),
  title_hr: z.string(),
  body_hr: z.string(),
  pinned: z.number().int(),
  active: z.number().int(),
  read_count: z.number().int(),
  publish_at: z.number().int().nullable(),
  created_at: z.number().int(),
  expires_at: z.number().int().nullable(),
});

function parseList<T extends string>(raw: string | null, schema: z.ZodType<T>): T[] | null {
  if (raw === null) return null;
  const parsed = z.array(schema).safeParse(JSON.parse(raw));
  return parsed.success ? parsed.data : null;
}

export async function createMessage(db: SqlDatabase, id: string, authorId: string, input: CreateMessage, now: number): Promise<void> {
  const titleHr = input.titleHr !== undefined && input.titleHr.length > 0 ? input.titleHr : input.titleEn;
  const bodyHr = input.bodyHr !== undefined && input.bodyHr.length > 0 ? input.bodyHr : input.bodyEn;
  const targetRoles =
    input.kind === 'announcement' && input.targetRoles !== null && input.targetRoles.length > 0
      ? JSON.stringify([...new Set(input.targetRoles)])
      : null;
  const targetRanks =
    input.kind === 'announcement' && input.targetRanks !== null && input.targetRanks.length > 0
      ? JSON.stringify([...new Set(input.targetRanks)])
      : null;
  const targetMatch: TargetMatch = input.kind === 'announcement' ? input.targetMatch : 'all';
  const recipientId = input.kind === 'direct' ? input.recipientId : null;
  const publishAt = input.kind === 'announcement' ? input.publishAt : null;
  const expiresBase = publishAt !== null && publishAt > now ? publishAt : now;
  const expiresAt = input.kind === 'announcement' && input.expiresInDays !== null ? expiresBase + input.expiresInDays * DAY_MS : null;
  await db
    .prepare(
      'INSERT INTO messages (id, kind, target_roles, target_ranks, target_match, recipient_id, title_en, body_en, title_hr, body_hr, pinned, publish_at, expires_at, active, created_by, created_at) ' +
        'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)',
    )
    .bind(
      id,
      input.kind,
      targetRoles,
      targetRanks,
      targetMatch,
      recipientId,
      input.titleEn,
      input.bodyEn,
      titleHr,
      bodyHr,
      input.pinned ? 1 : 0,
      publishAt,
      expiresAt,
      authorId,
      now,
    )
    .run();
}

export async function recipientExists(db: SqlDatabase, userId: string): Promise<boolean> {
  const row = await db.prepare("SELECT id FROM users WHERE id = ? AND status != 'deleted'").bind(userId).first();
  return row !== null;
}

/** Active, non-expired announcements for `role`/`rank` and direct messages for `userId`, pinned then newest first. */
export async function listInbox(db: SqlDatabase, userId: string, role: Role, rank: GivenRank, now: number): Promise<InboxResponse> {
  const cutoff = now - MESSAGE_RETENTION_DAYS * DAY_MS;
  const { results } = await db
    .prepare(
      'SELECT m.id, m.kind, m.target_roles, m.target_ranks, m.target_match, m.title_en, m.body_en, m.title_hr, m.body_hr, m.pinned, m.created_at, m.expires_at, r.read_at ' +
        'FROM messages m LEFT JOIN message_reads r ON r.message_id = m.id AND r.user_id = ? ' +
        'LEFT JOIN message_deletes d ON d.message_id = m.id AND d.user_id = ? ' +
        'WHERE m.active = 1 AND d.message_id IS NULL AND COALESCE(m.publish_at, m.created_at) > ? ' +
        'AND (m.publish_at IS NULL OR m.publish_at <= ?) AND (m.expires_at IS NULL OR m.expires_at > ?) ' +
        "AND (m.kind = 'announcement' OR m.recipient_id = ?) " +
        'ORDER BY m.pinned DESC, COALESCE(m.publish_at, m.created_at) DESC, m.id LIMIT ?',
    )
    .bind(userId, userId, cutoff, now, now, userId, MESSAGE_LIST_MAX * 2)
    .all();
  const visible = results
    .map((raw) => inboxRowSchema.parse(raw))
    .filter((row) =>
      row.kind === 'direct' ||
      announcementMatches(parseList(row.target_roles, roleSchema), parseList(row.target_ranks, rankSchema), row.target_match, role, rank),
    )
    .slice(0, MESSAGE_LIST_MAX)
    .map((row) => ({
      id: row.id,
      kind: row.kind,
      titleEn: row.title_en,
      bodyEn: row.body_en,
      titleHr: row.title_hr,
      bodyHr: row.body_hr,
      pinned: row.pinned === 1,
      read: row.read_at !== null,
      createdAt: row.created_at,
      expiresAt: row.expires_at,
    }));
  const unread = visible.filter((m) => !m.read).length;
  return inboxResponseSchema.parse({ messages: visible, unread });
}

/** Mark a message visible to `userId` as read; false when missing or not addressed to them. */
export async function markMessageRead(db: SqlDatabase, messageId: string, userId: string, role: Role, rank: GivenRank, now: number): Promise<boolean> {
  const row = await db
    .prepare('SELECT id, kind, target_roles, target_ranks, target_match, recipient_id, active, publish_at, expires_at FROM messages WHERE id = ?')
    .bind(messageId)
    .first();
  if (row === null) return false;
  const msg = z
    .object({
      id: z.string(),
      kind: z.enum(['announcement', 'direct']),
      target_roles: z.string().nullable(),
      target_ranks: z.string().nullable(),
      target_match: matchSchema,
      recipient_id: z.string().nullable(),
      active: z.number().int(),
      publish_at: z.number().int().nullable(),
      expires_at: z.number().int().nullable(),
    })
    .parse(row);
  if (msg.active !== 1 || (msg.publish_at !== null && msg.publish_at > now) || (msg.expires_at !== null && msg.expires_at <= now)) return false;
  if (msg.kind === 'direct' && msg.recipient_id !== userId) return false;
  if (
    msg.kind === 'announcement' &&
    !announcementMatches(parseList(msg.target_roles, roleSchema), parseList(msg.target_ranks, rankSchema), msg.target_match, role, rank)
  ) {
    return false;
  }
  await db
    .prepare('INSERT INTO message_reads (message_id, user_id, read_at) VALUES (?, ?, ?) ON CONFLICT (message_id, user_id) DO NOTHING')
    .bind(messageId, userId, now)
    .run();
  return true;
}

/** All announcements and direct messages for Staff tools, with read counts. */
export async function listStaffMessages(db: SqlDatabase): Promise<StaffMessageList> {
  const { results } = await db
    .prepare(
      'SELECT m.id, m.kind, m.target_roles, m.target_ranks, m.target_match, m.recipient_id, u.nickname AS recipient_name, m.title_en, m.body_en, m.title_hr, m.body_hr, ' +
        'm.pinned, m.active, m.publish_at, m.created_at, m.expires_at, (SELECT COUNT(*) FROM message_reads r WHERE r.message_id = m.id) AS read_count ' +
        'FROM messages m LEFT JOIN users u ON u.id = m.recipient_id ' +
        'ORDER BY m.active DESC, m.pinned DESC, COALESCE(m.publish_at, m.created_at) DESC, m.id LIMIT ?',
    )
    .bind(MESSAGE_LIST_MAX)
    .all();
  const messages = results
    .map((raw) => staffRowSchema.parse(raw))
    .map((row) => ({
      id: row.id,
      kind: row.kind,
      targetRoles: parseList(row.target_roles, roleSchema),
      targetRanks: parseList(row.target_ranks, rankSchema),
      targetMatch: row.target_match,
      recipientId: row.recipient_id,
      recipientName: row.recipient_name,
      titleEn: row.title_en,
      bodyEn: row.body_en,
      titleHr: row.title_hr,
      bodyHr: row.body_hr,
      pinned: row.pinned === 1,
      active: row.active === 1,
      readCount: row.read_count,
      publishAt: row.publish_at,
      createdAt: row.created_at,
      expiresAt: row.expires_at,
    }));
  return staffMessageListSchema.parse({ messages });
}

/** Archive a message (soft delete); false when missing. */
export async function archiveMessage(db: SqlDatabase, id: string): Promise<boolean> {
  const done = await db.prepare('UPDATE messages SET active = 0 WHERE id = ? AND active = 1').bind(id).run();
  return done.meta.changes === 1;
}

/** Hide a visible message from one player's inbox; false when missing or not addressed to them. */
export async function deleteInboxMessage(db: SqlDatabase, messageId: string, userId: string, role: Role, rank: GivenRank, now: number): Promise<boolean> {
  const row = await db
    .prepare('SELECT id, kind, target_roles, target_ranks, target_match, recipient_id, active, publish_at, expires_at FROM messages WHERE id = ?')
    .bind(messageId)
    .first();
  if (row === null) return false;
  const msg = z
    .object({
      id: z.string(),
      kind: z.enum(['announcement', 'direct']),
      target_roles: z.string().nullable(),
      target_ranks: z.string().nullable(),
      target_match: matchSchema,
      recipient_id: z.string().nullable(),
      active: z.number().int(),
      publish_at: z.number().int().nullable(),
      expires_at: z.number().int().nullable(),
    })
    .parse(row);
  if (msg.active !== 1 || (msg.publish_at !== null && msg.publish_at > now) || (msg.expires_at !== null && msg.expires_at <= now)) return false;
  if (msg.kind === 'direct' && msg.recipient_id !== userId) return false;
  if (
    msg.kind === 'announcement' &&
    !announcementMatches(parseList(msg.target_roles, roleSchema), parseList(msg.target_ranks, rankSchema), msg.target_match, role, rank)
  ) {
    return false;
  }
  await db
    .prepare('INSERT INTO message_deletes (message_id, user_id, deleted_at) VALUES (?, ?, ?) ON CONFLICT (message_id, user_id) DO NOTHING')
    .bind(messageId, userId, now)
    .run();
  return true;
}

/** Delete messages past their 7-day inbox retention (or explicit expiry), along with their read/delete markers. */
export async function forgetExpiredMessages(db: SqlDatabase, now: number): Promise<number> {
  const cutoff = now - MESSAGE_RETENTION_DAYS * DAY_MS;
  const old = 'SELECT id FROM messages WHERE COALESCE(publish_at, created_at) <= ? OR (expires_at IS NOT NULL AND expires_at <= ?)';
  await db.batch([
    db.prepare(`DELETE FROM message_reads WHERE message_id IN (${old})`).bind(cutoff, now),
    db.prepare(`DELETE FROM message_deletes WHERE message_id IN (${old})`).bind(cutoff, now),
  ]);
  const gone = await db
    .prepare('DELETE FROM messages WHERE COALESCE(publish_at, created_at) <= ? OR (expires_at IS NOT NULL AND expires_at <= ?)')
    .bind(cutoff, now)
    .run();
  return gone.meta.changes;
}
