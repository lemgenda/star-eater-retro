/**
 * The nickname token (owner, 2026-12-26): a nickname changes only for a
 * token. An account that has not changed it for 30 days holds one, a second
 * may be found in Santa Adventure, and at most one is kept.
 */
import * as z from 'zod';
import { NICKNAME_CHANGE_INTERVAL_MS } from '../../../../shared/accounts-contract.ts';
import type { SqlDatabase } from '../env.ts';

const rowSchema = z.object({ nickname_changed_at: z.number().int().nullable(), nick_token: z.number().int() });
type TokenRow = z.infer<typeof rowSchema>;

/** When the account gets its next token, or null while it holds one. */
export function nextNickTokenAt(row: TokenRow, now: number): number | null {
  if (row.nick_token > 0 || row.nickname_changed_at === null) return null;
  const next = row.nickname_changed_at + NICKNAME_CHANGE_INTERVAL_MS;
  return next > now ? next : null;
}

export async function holdsNickToken(db: SqlDatabase, userId: string, now: number): Promise<boolean> {
  const row = await db.prepare('SELECT nickname_changed_at, nick_token FROM users WHERE id = ?').bind(userId).first();
  return row !== null && nextNickTokenAt(rowSchema.parse(row), now) === null;
}

/** Keep a found token; false when the account holds one already. */
export async function keepNickToken(db: SqlDatabase, userId: string, now: number): Promise<boolean> {
  if (await holdsNickToken(db, userId, now)) return false;
  const kept = await db.prepare('UPDATE users SET nick_token = 1, updated_at = ? WHERE id = ? AND nick_token = 0').bind(now, userId).run();
  return kept.meta.changes === 1;
}

/** Change the nickname and use the token in one statement, so neither happens without the other. False without a token. */
export async function renameForToken(db: SqlDatabase, userId: string, nickname: string, now: number): Promise<boolean> {
  const renamed = await db
    .prepare(
      'UPDATE users SET nickname = ?, nickname_changed_at = ?, nick_token = 0, updated_at = ? ' +
        'WHERE id = ? AND (nick_token = 1 OR nickname_changed_at IS NULL OR nickname_changed_at <= ?)',
    )
    .bind(nickname, now, now, userId, now - NICKNAME_CHANGE_INTERVAL_MS)
    .run();
  return renamed.meta.changes === 1;
}
