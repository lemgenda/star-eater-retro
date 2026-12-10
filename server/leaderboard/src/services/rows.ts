/** Row schemas: every SQL result is parsed before use. */
import * as z from 'zod';
import { gameModeSchema } from '../../../../shared/leaderboard-contract.ts';

export const countRowSchema = z.object({ n: z.number().int().nonnegative() });

export const runRowSchema = z.object({
  id: z.string(),
  seed: z.number().int(),
  mode: gameModeSchema,
  issued_at: z.number().int(),
  status: z.enum(['open', 'submitted', 'expired']),
});

export const scoreRowSchema = z.object({
  name: z.string(),
  score: z.number().int(),
  level: z.number().int(),
  mode: gameModeSchema,
  bosses: z.number().int(),
  continues: z.number().int(),
  assist: z.number().int(),
  created_at: z.number().int(),
});

export type RunRow = z.infer<typeof runRowSchema>;
export type ScoreRow = z.infer<typeof scoreRowSchema>;

/** Parses a COUNT(*) AS n row; a missing row counts as zero. */
export const countOf = (row: Record<string, unknown> | null): number => (row === null ? 0 : countRowSchema.parse(row).n);
