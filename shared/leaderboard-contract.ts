/**
 * Leaderboard wire contract shared by the game client and the Worker.
 * Free of DOM and Worker APIs (guide Section 5).
 */
import * as z from 'zod';
import { PILOT_RANKS } from './pilot-rank.ts';
import { ROLES } from './roles.ts';
import { DAY_MS } from './durations.ts';

// Keep schema validation compatible with the site's strict CSP. This disables
// Zod's dynamic-code JIT optimization; parsing and validation remain enabled.
z.config({ jitless: true });

export const API_VERSION = 'v1';
export const TICKET_TTL_MS = DAY_MS;
export const NAME_MAX = 12;
export const BOARD_LIMIT_MAX = 100;

/**
 * Rules version of newly stored scores. Endless boards list only scores of
 * the current ruleset (2 since the shield and hull model); campaign boards
 * list every ruleset, because the campaign rules did not change.
 */
export const SCORE_RULESET = 2;

export const gameModeSchema = z.enum(['campaign', 'endless']);

const BOARD_IDS = [
  'campaign',
  'endless',
  'weekly-campaign',
  'weekly-endless',
  // Survival by players who have not finished the campaign, whose first levels are easier.
  'newcomer-endless',
  'weekly-newcomer',
  'assist-campaign',
  'assist-endless',
] as const;
export const boardIdSchema = z.enum(BOARD_IDS);

/** Letters (any script), digits, space, '-' and '_'; 1 to 12 after trim. */
export const NAME_PATTERN = new RegExp(`^[\\p{L}\\p{N} _-]{1,${String(NAME_MAX)}}$`, 'u');

export const playerNameSchema = z
  .string()
  .transform((s) => s.trim().replace(/\s+/g, ' '))
  .pipe(z.string().regex(NAME_PATTERN));

export const createRunRequestSchema = z.object({
  mode: gameModeSchema,
  /** Seconds a Survival run kept on the device was played before; the server credits what earlier tickets prove. */
  playedS: z.int().min(0).max(30 * 24 * 3600).optional(),
});

export const runTicketSchema = z.object({
  runId: z.uuid(),
  seed: z.int().min(0).max(0xffffffff),
  mode: gameModeSchema,
  issuedAt: z.int().nonnegative(),
  expiresAt: z.int().nonnegative(),
});

export const runSubmissionSchema = z.object({
  runId: z.uuid(),
  name: playerNameSchema,
  score: z.int().min(0).max(100_000_000),
  level: z.int().min(1).max(10_000),
  mode: gameModeSchema,
  bosses: z.int().min(0).max(5),
  durationS: z.int().min(0).max(TICKET_TTL_MS / 1000),
  assist: z.boolean(),
  continues: z.int().min(0).max(10_000),
  victory: z.boolean(),
});

export const submitResultSchema = z.object({
  accepted: z.literal(true),
  name: z.string(),
  board: boardIdSchema,
  rank: z.int().min(1).nullable(),
  weeklyRank: z.int().min(1).nullable(),
  /** The ranks are those of the boards for newcomers; `board` stays `endless`, which every version of the game knows. */
  newcomer: z.boolean().optional(),
});

const boardEntrySchema = z.object({
  rank: z.int().min(1),
  name: z.string(),
  score: z.int().min(0),
  level: z.int().min(1),
  mode: gameModeSchema,
  bosses: z.int().min(0),
  continues: z.int().min(0),
  assist: z.boolean(),
  createdAt: z.int().nonnegative(),
  /** The player's rank; only on the first entry, and never from a Worker before v0.63.0. */
  pilotRank: z.enum(PILOT_RANKS).optional(),
  /** Their role; as `pilotRank`, and never from a Worker before v0.110.0. */
  pilotRole: z.enum(ROLES).optional(),
});

export const boardResponseSchema = z.object({
  board: boardIdSchema,
  entries: z.array(boardEntrySchema).max(BOARD_LIMIT_MAX),
});

const ERROR_CODES = [
  'badRequest',
  'ticketInvalid',
  'ticketExpired',
  'ticketUsed',
  'rateLimited',
  'implausible',
  'notFound',
  'forbidden',
  'internal',
  'unauthorized',
  'conflict',
  'weakPassword',
  'nicknameRejected',
  'linkInvalid',
  'unavailable',
  'banned',
  'noToken',
  'mfaRequired',
] as const;

export const errorResponseSchema = z.object({
  error: z.enum(ERROR_CODES),
  reason: z.string().optional(),
  retryAfter: z.int().positive().optional(),
});

export type GameModeWire = z.infer<typeof gameModeSchema>;
export type BoardId = z.infer<typeof boardIdSchema>;
export type RunTicket = z.infer<typeof runTicketSchema>;
export type RunSubmission = z.infer<typeof runSubmissionSchema>;
export type SubmitResult = z.infer<typeof submitResultSchema>;
export type BoardEntry = z.infer<typeof boardEntrySchema>;
export type BoardResponse = z.infer<typeof boardResponseSchema>;
export type ErrorCode = (typeof ERROR_CODES)[number];

/** The all-time and weekly boards a submission appears on. */
export function boardsFor(mode: GameModeWire, assist: boolean, newcomer = false): { main: BoardId; weekly: BoardId | null } {
  if (assist) return { main: mode === 'campaign' ? 'assist-campaign' : 'assist-endless', weekly: null };
  if (mode === 'endless' && newcomer) return { main: 'newcomer-endless', weekly: 'weekly-newcomer' };
  return mode === 'campaign'
    ? { main: 'campaign', weekly: 'weekly-campaign' }
    : { main: 'endless', weekly: 'weekly-endless' };
}

/** Monday 00:00 UTC of the week containing `epochMs`. */
export function weekStart(epochMs: number): number {
  const d = new Date(epochMs);
  const day = (d.getUTCDay() + 6) % 7;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day);
}
