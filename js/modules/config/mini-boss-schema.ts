/** Mini bosses of the campaign (data/mini-bosses.json): levels, skills, toughness and rewards. */
import * as z from 'zod';
import { bossAttackIdSchema, bossIdSchema } from './schemas.ts';
import { fraction, nonNegative, positive } from './schema-primitives.ts';

/** Powers a player may try for one level before the big boss gives them for good. */
const trialPowerSchema = z.enum(['shield', 'ionPulse', 'extendedPower']);

const rewardSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('starPower'), seconds: positive }),
  /** A pickup `after` seconds of play on the next level. */
  z.object({ kind: z.literal('item'), item: z.enum(['greenStar', 'purpleStar', 'redRocket']), after: nonNegative }),
  z.object({ kind: z.literal('trial'), power: trialPowerSchema }),
  /** The StarBlaster with every bullet its magazine holds. */
  z.object({ kind: z.literal('fullMagazine') }),
]);

const phaseSchema = z.int().min(1).max(3);

const levelSchema = z.object({
  level: z.int().min(1),
  boss: bossIdSchema,
  count: z.int().min(1).max(2),
  /** Skill and pace are those of this phase of the big boss. */
  phase: phaseSchema,
  /** Azure Bombs one of them takes. */
  hits: z.int().min(1),
  /** Points for each one beaten. */
  score: z.int().min(0),
  /** What the next level starts with. */
  rewards: z.array(rewardSchema).min(1),
});

/** Mini bosses of Survival: which ones come is a matter of their threat and the score of the player. */
const survivalSchema = z.object({
  /** Every so many levels, unless the level belongs to the big bosses. */
  every: z.int().min(2),
  /** Skill and pace are those of this phase of the big boss. */
  phase: phaseSchema,
  /** Hull as a share of the one the same boss has on a boss level of Survival. */
  hull: fraction.min(0.01),
  /** The most of them at once from a level on. */
  counts: z.array(z.object({ fromLevel: z.int().min(1), max: z.int().min(1).max(5) })).min(1),
  /** Points for a beaten one, by its threat. */
  pointsPerThreat: positive,
  /** What the next level starts with, in turn. */
  rewards: z.array(z.array(rewardSchema).min(1)).min(1),
  /** The threat of each boss with each skill, from measured fights. */
  threat: z.record(bossIdSchema, z.partialRecord(bossAttackIdSchema, positive)),
});

export const miniBossesFileSchema = z.object({
  /** Share of the big boss's size. */
  size: positive.max(1),
  /** Seconds between the starts of two skills of a pair. */
  attackGap: nonNegative,
  /** How much longer than its boss a mini boss of the campaign waits between two uses of its only skill. */
  campaignRest: positive.min(1),
  /** A pair keeps `distance` times its size between them and makes way at `speed` px/s. */
  spacing: z.object({ distance: positive, speed: positive }),
  /** The marked boss of a pair takes the damage; the mark is drawn anew after `every` seconds. */
  target: z.object({ every: positive, warning: positive }),
  /** The skills of a boss that its mini bosses may have. */
  skills: z.record(bossIdSchema, z.array(bossAttackIdSchema).min(1)),
  levels: z.array(levelSchema),
  survival: survivalSchema,
});

export type MiniBossRules = z.infer<typeof miniBossesFileSchema>;
export type MiniBossLevel = MiniBossRules['levels'][number];
export type HeadStart = MiniBossLevel['rewards'];
export type TrialPower = z.infer<typeof trialPowerSchema>;
