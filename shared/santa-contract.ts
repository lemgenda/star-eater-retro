/**
 * Santa Adventure wire formats (docs/events/santa-season-2026.md), shared by
 * the game and the Worker. The server keeps the run, the lives and the
 * Presents; the game reports what happened and plays by the answer.
 */
import * as z from 'zod';
import gameJson from '../data/game.json' with { type: 'json' };
import { runTicketSchema } from './leaderboard-contract.ts';
import { SAVE_DATA_MAX } from './progress-contract.ts';

const PRESENTS_MAX = 1_000_000;
const LIVES_MAX = gameJson.player.maxLives;
const presentsSchema = z.int().min(0).max(PRESENTS_MAX);
const livesSchema = z.int().min(0).max(LIVES_MAX);
const levelSchema = z.int().min(1).max(10_000);

/** What the calendar gives today: skill level and the rarity of the two items. */
const seasonSchema = z.object({
  skill: z.int().min(1).max(10),
  presentRarity: z.number().positive().nullable(),
  nickTokenRarity: z.number().positive().nullable(),
});

const boardEntrySchema = z.object({ rank: z.int().min(1), name: z.string(), presents: presentsSchema, level: levelSchema });
export const SANTA_BOARD_SIZE = 10;

/** GET /santa: the player's standing today and the high scores of the event. */
export const santaStatusSchema = z.object({
  lives: livesSchema,
  presents: presentsSchema,
  skill: z.int().min(1).max(10),
  /** Whether a run waits to go on. */
  started: z.boolean(),
  livesResetAt: z.int(),
  endsAt: z.int(),
  board: z.array(boardEntrySchema).max(SANTA_BOARD_SIZE),
});
export type SantaStatus = z.infer<typeof santaStatusSchema>;

/** POST /santa/runs: a visit begins; `save` is the run where it was left. */
export const santaStartSchema = z.object({
  ticket: runTicketSchema,
  season: seasonSchema,
  lives: livesSchema,
  presents: presentsSchema,
  save: z.object({ format: z.int(), data: z.string() }).nullable(),
});
export type SantaStart = z.infer<typeof santaStartSchema>;

/** PUT /santa/runs: how the run stands; `save` only at the start of a level. */
export const santaReportSchema = z.object({
  runId: z.uuid(),
  presents: presentsSchema,
  lives: livesSchema,
  level: levelSchema,
  save: z.object({ format: z.int().min(1).max(1000), gameVer: z.string().min(1).max(32), data: z.string().min(2).max(SAVE_DATA_MAX) }).nullable(),
});
export type SantaReport = z.infer<typeof santaReportSchema>;

/** The answer: the values of the day, and the lives when midnight gave new ones. */
export const santaAnswerSchema = z.object({ season: seasonSchema, newLives: livesSchema.nullable() });
export type SantaAnswer = z.infer<typeof santaAnswerSchema>;

export const santaTokenSchema = z.object({ runId: z.uuid() });

/**
 * Most Presents `seconds` of a visit can give: one per cooldown of the most
 * common rarity, one that was ready at once, and one for clock differences.
 */
export const presentsWithin = (seconds: number): number => Math.floor(Math.max(0, seconds) / gameJson.collectables.rarities['1'].cooldown) + 2;
