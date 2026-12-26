/** Row schemas: every SQL result is parsed before use. */
import * as z from 'zod';
import { gameModeSchema } from '../../../../shared/leaderboard-contract.ts';

const countRowSchema = z.object({ n: z.number().int().nonnegative() });

export const runRowSchema = z.object({
  id: z.string(),
  seed: z.number().int(),
  mode: gameModeSchema,
  issued_at: z.number().int(),
  status: z.enum(['open', 'submitted', 'expired']),
  /** Play time a loaded save already proved (phase E); 0 for a fresh run. */
  credit_s: z.number().int(),
  /** Saves loaded along the way to this run. */
  loads: z.number().int(),
  user_id: z.string().nullable(),
  /** The event a run belongs to (`santa-2026`); null for a normal run. */
  event: z.string().nullable(),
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

export const sessionRowSchema = z.object({
  user_id: z.string(),
  kind: z.enum(['setup', 'full']),
  last_seen: z.number().int(),
  expires_at: z.number().int(),
});

export const emailTokenRowSchema = z.object({ user_id: z.string(), new_email: z.string().nullable() });

export type RunRow = z.infer<typeof runRowSchema>;

/** Parses a COUNT(*) AS n row; a missing row counts as zero. */
export const countOf = (row: Record<string, unknown> | null): number => (row === null ? 0 : countRowSchema.parse(row).n);
