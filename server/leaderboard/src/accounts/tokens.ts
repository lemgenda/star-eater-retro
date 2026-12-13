/**
 * Save and Load Tokens (design Section 6.2). The account holds at most
 * `TOKEN_MAX` of each (also a CHECK on the table); a run may add one of a
 * kind per `TOKEN_GAIN_SECONDS[kind]` of its play time (the token's spawn
 * cooldown in the data). Spending is a guarded
 * decrement, so two devices can never spend the same token.
 */
import * as z from 'zod';
import { TOKEN_GAIN_SECONDS, TOKEN_MAX, type TokenKind, type TokenPurse } from '../../../../shared/progress-contract.ts';
import type { SqlDatabase } from '../env.ts';

const COLUMN: Readonly<Record<TokenKind, { held: string; gains: string }>> = {
  save: { held: 'save_tokens', gains: 'save_gains' },
  load: { held: 'load_tokens', gains: 'load_gains' },
};

const purseRowSchema = z.object({ save_tokens: z.number().int(), load_tokens: z.number().int() });

export async function tokensOf(db: SqlDatabase, userId: string): Promise<TokenPurse> {
  const row = await db.prepare('SELECT save_tokens, load_tokens FROM profiles WHERE user_id = ?').bind(userId).first();
  if (row === null) return { save: 0, load: 0 };
  const parsed = purseRowSchema.parse(row);
  return { save: parsed.save_tokens, load: parsed.load_tokens };
}

/** Gains this run may still report for `kind`, given its proven play time. */
const gainsAllowed = (kind: TokenKind, playS: number): number => Math.floor(playS / TOKEN_GAIN_SECONDS[kind]);

/**
 * Add one token from a run. False when the run has used up its gains for
 * that kind, or the account already holds the maximum.
 */
export async function gainToken(db: SqlDatabase, userId: string, runId: string, kind: TokenKind, playS: number): Promise<boolean> {
  const c = COLUMN[kind];
  const counted = await db
    .prepare(`UPDATE runs SET ${c.gains} = ${c.gains} + 1 WHERE id = ? AND user_id = ? AND ${c.gains} < ?`)
    .bind(runId, userId, gainsAllowed(kind, playS))
    .run();
  if (counted.meta.changes !== 1) return false;
  const added = await db
    .prepare(`UPDATE profiles SET ${c.held} = ${c.held} + 1 WHERE user_id = ? AND ${c.held} < ?`)
    .bind(userId, TOKEN_MAX)
    .run();
  return added.meta.changes === 1;
}

/** Spend one token; false when none is left. */
export async function spendToken(db: SqlDatabase, userId: string, kind: TokenKind): Promise<boolean> {
  const c = COLUMN[kind];
  const spent = await db.prepare(`UPDATE profiles SET ${c.held} = ${c.held} - 1 WHERE user_id = ? AND ${c.held} > 0`).bind(userId).run();
  return spent.meta.changes === 1;
}

/** Give a token back after a spend whose write did not happen. */
export async function refundToken(db: SqlDatabase, userId: string, kind: TokenKind): Promise<void> {
  const c = COLUMN[kind];
  await db.prepare(`UPDATE profiles SET ${c.held} = ${c.held} + 1 WHERE user_id = ? AND ${c.held} < ?`).bind(userId, TOKEN_MAX).run();
}
