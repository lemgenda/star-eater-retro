/**
 * Schema for data/difficulty.json: how dangerous an enemy or a boss is and
 * how good the player is (docs/implementation-plan.md, section 5.2). Every share runs from 0 to 1;
 * a weight says how much its share counts, and a kind factor scales the sum.
 */
import * as z from 'zod';
import { fraction, nonNegative, positive } from './schema-primitives.ts';
import { aimLevelSchema, bossIdSchema, movementIdSchema } from './schemas.ts';

/** The five shares of a threat, in display order. */
export const THREAT_SHARES = ['hull', 'damage', 'pace', 'cunning', 'powers'] as const;
export type ThreatShare = (typeof THREAT_SHARES)[number];

const threatSchema = z.object({
  weights: z.record(z.enum(THREAT_SHARES), nonNegative),
  kinds: z.object({ ram: positive, burst: positive, beam: positive, dual: positive, boss: positive }),
  /** Fast ships and small ones are harder to hit. */
  pace: z.object({ speed: fraction, smallness: fraction }),
  cunning: z.object({ movement: fraction, aim: fraction }),
  movement: z.record(movementIdSchema, fraction),
  aim: z.record(aimLevelSchema, fraction),
  powers: z.object({
    ram: z.object({ base: fraction, steering: fraction }),
    burst: z.object({ base: fraction, volley: fraction }),
    beam: z.object({ base: fraction, turning: fraction }),
    dual: z.object({ base: fraction, burst: fraction, beam: fraction }),
  }),
  /** Exponent on a boss's hull share: below 1, a giant hull counts for less than its size. */
  bossHullCurve: positive,
  /** Bosses change with every phase, so these shares are set from measured fights. */
  bosses: z.record(bossIdSchema, z.object({ damage: fraction, pace: fraction, cunning: fraction, powers: fraction })),
});

const pilotSchema = z.object({
  /** The form of a new run, and of a run saved before the score existed. */
  start: fraction,
  /** How far one level moves the form toward itself. */
  smoothing: fraction,
  weights: z
    .object({ ship: nonNegative, levels: nonNegative, kills: nonNegative, accuracy: nonNegative, hull: nonNegative })
    .refine((w) => w.ship + w.levels + w.kills + w.accuracy + w.hull > 0, { error: 'every weight is 0' }),
  /** Cleared levels at which their share is one half. */
  levelsForHalf: positive,
  /** Kills for each whole hull lost that give one half. */
  killsPerHull: positive,
  /** The accuracy that counts as full. */
  goodAccuracy: positive.max(1),
  /** How many shots a second of beam stands for when both weapons are used. */
  beamShotsPerSecond: positive,
});

export const difficultyFileSchema = z.object({ pilot: pilotSchema, threat: threatSchema });
export type DifficultyRules = z.infer<typeof difficultyFileSchema>;
