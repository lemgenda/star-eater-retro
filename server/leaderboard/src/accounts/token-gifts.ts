/** Tokens as gifts from admins (owner, 2026-12-27): any kind, one at a time, never beyond what an account may hold. */
import { ACCOUNT_TOKEN_MAX, type AccountToken, type AccountTokens } from '../../../../shared/account-tokens.ts';
import type { SqlDatabase } from '../env.ts';
import { holdsNickToken, keepNickToken } from './nick-token.ts';
import { addToken, tokensOf } from './tokens.ts';

/** Every token the account holds. */
export async function accountTokens(db: SqlDatabase, userId: string, now: number): Promise<AccountTokens> {
  return { ...(await tokensOf(db, userId)), nickname: (await holdsNickToken(db, userId, now)) ? ACCOUNT_TOKEN_MAX.nickname : 0 };
}

/** Give one token; false when the account holds the maximum. */
export function giveToken(db: SqlDatabase, userId: string, token: AccountToken, now: number): Promise<boolean> {
  return token === 'nickname' ? keepNickToken(db, userId, now) : addToken(db, userId, token);
}
