/** Every token an account can hold: the Footlocker shows them, and admins give them (`POST /admin/users/:id/gift`). */
import * as z from 'zod';
import { TOKEN_MAX } from './progress-contract.ts';

export const ACCOUNT_TOKENS = ['save', 'load', 'nickname', 'pilot'] as const;
export type AccountToken = (typeof ACCOUNT_TOKENS)[number];

/** Nickname tokens an account keeps at most. */
const NICK_TOKEN_MAX = 1;

/** The most an account may hold; a gift never goes beyond it. */
export const ACCOUNT_TOKEN_MAX: Readonly<Record<AccountToken, number>> = { ...TOKEN_MAX, nickname: NICK_TOKEN_MAX };

export const accountTokensSchema = z.record(z.enum(ACCOUNT_TOKENS), z.int().min(0));
export type AccountTokens = z.infer<typeof accountTokensSchema>;

/** One token as a gift from an admin. */
export const tokenGiftSchema = z.object({ token: z.enum(ACCOUNT_TOKENS) });
