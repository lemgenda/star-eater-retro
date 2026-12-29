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
  /** The form of a new run of Survival by somebody who has not finished the campaign: its first levels are easier. */
  newcomerStart: fraction,
  /** How far one level moves the form toward itself. */
  smoothing: fraction,
  weights: z
    .object({ ship: nonNegative, levels: nonNegative, kills: nonNegative, accuracy: nonNegative, hull: nonNegative, pickups: nonNegative })
    .refine((w) => w.ship + w.levels + w.kills + w.accuracy + w.hull + w.pickups > 0, { error: 'every weight is 0' }),
  /** Cleared levels at which their share is one half. */
  levelsForHalf: positive,
  /** Kills for each whole hull lost that give one half. */
  killsPerHull: positive,
  /** The accuracy that counts as full. */
  goodAccuracy: positive.max(1),
  /** How many shots a second of beam stands for when both weapons are used. */
  beamShotsPerSecond: positive,
});

const attackKind = z.enum(['ram', 'burst', 'beam', 'dual']);

const budgetSchema = z.object({
  /**
   * Threat of a level: `start`, plus a part of `levels` that grows ever more
   * slowly (one half at `levelsForHalf`), plus `perScore` times the score of
   * the player, which so still counts on the highest levels.
   */
  start: nonNegative,
  levels: nonNegative,
  levelsForHalf: positive,
  perScore: nonNegative,
  limits: z.tuple([positive, positive]).refine(([low, high]) => high >= low, { error: 'limits run backwards' }),
  /** How far the enemies of a level may miss the budget. */
  tolerance: positive,
  /** Kinds that are stronger together: the share added to a level that has both. */
  pairs: z.array(z.object({ kinds: z.tuple([attackKind, attackKind]), surcharge: fraction })),
});

/** Points for a destroyed enemy, by its threat. */
const pointsSchema = z.object({ perThreat: positive, roundTo: z.int().min(1) });

const bossesSchema = z.object({
  /** How many of the best fitting groups the draw picks from. */
  choices: z.int().min(1),
  /** Smaller ships beside the bosses: `start` from `fromLevel`, one more every `every` levels. */
  escorts: z.object({ fromLevel: z.int().min(1), start: z.int().min(0), every: z.int().min(1), most: z.int().min(0) }),
});

const reinforcementsSchema = z.object({
  /** They come when this share of the threat is down, one share for each time ... */
  threatDown: z.array(fraction),
  /** ... in less than this share of the expected time ... */
  timeShare: fraction,
  /** ... with more than this share of the hull left. */
  hullAbove: fraction,
  /** Their threat as a share of that of a full field, drawn between the two. */
  extra: z.tuple([fraction, fraction]).refine(([low, high]) => high >= low, { error: 'extra runs backwards' }),
  /** The expected time of a level, for each point of threat. */
  secondsPerThreat: positive,
});

export const difficultyFileSchema = z.object({
  /** Whether Survival levels follow the player; off, they are those of the planner alone. */
  active: z.boolean(),
  pilot: pilotSchema,
  budget: budgetSchema,
  points: pointsSchema,
  bosses: bossesSchema,
  reinforcements: reinforcementsSchema,
  threat: threatSchema,
});
export type DifficultyRules = z.infer<typeof difficultyFileSchema>;
