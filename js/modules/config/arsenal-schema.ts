/**
 * Schema for data/arsenal.json: the StarBlaster, the Nose Beam, the growth
 * of Ion Pulse and Star Power, and the ship components that grow with use
 * (design: docs/endless-evolution-design.md, Sections 3, 4 and 6; spec
 * 20.3 and 20.5). Each growing stat is a mastery track.
 */
import * as z from 'zod';
import { collectableKindSchema } from './schemas.ts';
import { fraction, positive } from './schema-primitives.ts';

/**
 * A stat that moves from `start` to `best` as its use counter reaches
 * `milestone`. `best` may be lower than `start` (cooldowns, energy use).
 */
const masteryTrackSchema = z
  .object({
    start: z.number().nonnegative(),
    best: z.number().nonnegative(),
    milestone: positive,
    badge: z.string().regex(/^[A-Z][A-Za-z]+$/).optional(),
  })
  .refine((t) => t.start !== t.best, { error: 'start and best must differ' });

const badgeSchema = z.string().regex(/^[A-Z][A-Za-z]+$/);

/**
 * Something a track's rank unlocks (spec 20.5): `id` names it for the
 * simulation and the ship layers, `badge` (optional) is awarded with it.
 */
const milestoneSchema = <K extends string>(tracks: readonly [K, ...K[]]) =>
  z.object({
    id: z.string().regex(/^[a-z][A-Za-z]+$/),
    track: z.enum(tracks),
    rank: z.int().min(1),
    badge: badgeSchema.optional(),
  });

/** One growing value of a ship component (spec 20.3). */
const shipTrack = <K extends string>(stat: K) => z.object({ stats: z.object({ [stat]: masteryTrackSchema } as Record<K, typeof masteryTrackSchema>) });

export const arsenalFileSchema = z.object({
  /** Exponent of the shared growth curve; below 1 front-loads growth. */
  masteryExponent: z.number().gt(0).max(1),
  /** Exponent for rank thresholds: uses for rank k = milestone * (k / masteryRanks)^masteryRankExponent. */
  masteryRankExponent: z.number().min(1),
  /** Displayed ranks up to the goal (spec 20.5). */
  masteryRanks: z.int().min(1),
  starBlaster: z.object({
    unlock: z
      .object({
        fromLevel: z.int().min(1),
        toLevel: z.int().min(1),
        startChance: fraction,
        /** Active seconds into the level when the pickup appears, as [min, max]. */
        appearAfter: z.tuple([z.number().nonnegative(), z.number().nonnegative()]),
      })
      .refine((u) => u.toLevel > u.fromLevel, { error: 'toLevel must follow fromLevel' })
      .refine((u) => u.appearAfter[1] >= u.appearAfter[0], { error: 'appearAfter must be [min, max]' }),
    magazine: z
      .object({ unlockCapacity: z.int().min(1), storageStep: z.int().min(1), maxCapacity: z.int().min(1) })
      .refine((m) => m.maxCapacity >= m.unlockCapacity, { error: 'maxCapacity below unlockCapacity' }),
    /** Seconds per bullet made by the Ammo Fabricator (Endless Mode only). */
    fabricatorInterval: positive,
    shot: z.object({ radius: positive, maxShots: z.int().min(1) }),
    /** In goal order (spec 20.5, D-08): rate of fire first. */
    stats: z.object({
      fireInterval: masteryTrackSchema,
      range: masteryTrackSchema,
      bulletSpeed: masteryTrackSchema,
      damage: masteryTrackSchema,
    }),
    milestones: z.array(milestoneSchema(['range', 'fireInterval', 'bulletSpeed', 'damage'])),
  }),
  noseBeam: z.object({
    /** The beam is unavailable until this collectable is picked up, once a run (spec 20.5). */
    unlock: z.object({ collectable: collectableKindSchema, structuralIntegrityLevel: z.int().min(0) }),
    energy: z
      .object({
        unlockCapacity: z.int().min(1),
        bankStep: z.int().min(1),
        maxCapacity: z.int().min(1),
        reactorRegen: positive,
      })
      .refine((e) => e.maxCapacity >= e.unlockCapacity, { error: 'maxCapacity below unlockCapacity' }),
    /** Cooldowns the beam stays locked after an overheat. */
    overheatLock: positive,
    /** The pack's six in goal order, then today's overheat chance and duration (spec 20.5, D-09). */
    stats: z.object({
      width: masteryTrackSchema,
      range: masteryTrackSchema,
      /** Growth of the beam's reach per second of a sweep (P-12). */
      reachSpeed: masteryTrackSchema,
      energyUse: masteryTrackSchema,
      cooldown: masteryTrackSchema,
      damagePerSecond: masteryTrackSchema,
      overheatChance: masteryTrackSchema,
      duration: masteryTrackSchema,
    }),
    milestones: z.array(
      milestoneSchema(['range', 'width', 'energyUse', 'overheatChance', 'duration', 'cooldown', 'damagePerSecond', 'reachSpeed']),
    ),
    /** Rank 10 power-down sweep, drawn by the ship layers (P-14). */
    rearSweep: z.object({ degrees: positive, seconds: positive }),
  }),
  ionPulse: z.object({
    stats: z.object({
      radius: masteryTrackSchema,
      /** Seconds for the ring to reach its radius. */
      expandTime: masteryTrackSchema,
      damage: masteryTrackSchema,
      /** Pixels a regular enemy is pushed outward by the ring. */
      push: masteryTrackSchema,
      cooldown: masteryTrackSchema,
    }),
    milestones: z.array(milestoneSchema(['radius', 'expandTime', 'damage', 'push', 'cooldown'])),
    /** Extra radius with the `pulseReach` milestone (P-11). */
    reachBonus: z.number().nonnegative(),
    /** The `secondaryPulse` milestone (P-13): a weaker ring after the first fades. */
    secondary: z.object({ delay: z.number().nonnegative(), share: fraction, cooldownFactor: z.number().min(1) }),
  }),
  starPower: z.object({
    stats: z.object({ damagePerSecond: masteryTrackSchema, auraRadius: masteryTrackSchema }),
  }),
  /** Shield HP from seconds of active shield (Endless). */
  shieldCapacitor: shipTrack('capacity'),
  /** Shield HP per second from shield HP regenerated (Endless). */
  shieldRegulator: shipTrack('regen'),
  /** Speed multiplier from seconds of thrust (Endless only, P-07). */
  rearJets: shipTrack('speed').extend({
    /** The most the Santa ship gets, whose skill comes from the day and not from flying. */
    santaMax: z.number().min(1),
  }),
});

export type MasteryMilestone = z.infer<ReturnType<typeof milestoneSchema>>;

export type ArsenalRules = z.infer<typeof arsenalFileSchema>;
export type MasteryTrack = z.infer<typeof masteryTrackSchema>;
