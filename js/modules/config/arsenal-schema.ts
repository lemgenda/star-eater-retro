/**
 * Schema for data/arsenal.json: the StarBlaster, the Nose Beam and the
 * growth of Ion Pulse and Star Power (design: docs/endless-evolution-design.md,
 * Sections 3, 4 and 6). Each growing stat is a mastery track.
 */
import * as z from 'zod';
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

/** Ranks shown per track: rank r of 10 is reached at r tenths of the goal. */
export const MASTERY_RANKS = 10;

const rank = z.int().min(1).max(MASTERY_RANKS);

/** A point on the ship in ship sizes: forward of the centre and to the side (mirrored left and right). */
const shipPointSchema = z.object({ forward: z.number().min(-0.5).max(0.5), side: z.number().min(0).max(0.5) });

export const arsenalFileSchema = z.object({
  /** Exponent of the shared growth curve; below 1 front-loads growth. */
  masteryExponent: z.number().gt(0).max(1),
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
    /**
     * Guns by damage rank (owner, Stage 7): the nose gun below `wingRank`,
     * the two inner-wing guns from it, and all three from `fullRank`.
     * Every gun fires its own bullet on a trigger pull.
     */
    guns: z
      .object({ track: z.literal('damage'), wingRank: rank, fullRank: rank, nose: shipPointSchema, wing: shipPointSchema })
      .refine((g) => g.fullRank > g.wingRank, { error: 'fullRank must follow wingRank' }),
    stats: z.object({
      range: masteryTrackSchema,
      fireInterval: masteryTrackSchema,
      bulletSpeed: masteryTrackSchema,
      damage: masteryTrackSchema,
    }),
  }),
  noseBeam: z.object({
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
    stats: z.object({
      range: masteryTrackSchema,
      width: masteryTrackSchema,
      energyUse: masteryTrackSchema,
      overheatChance: masteryTrackSchema,
      duration: masteryTrackSchema,
      cooldown: masteryTrackSchema,
      damagePerSecond: masteryTrackSchema,
      /** Pixels per second the beam grows toward its reach at the start of a sweep. */
      reachSpeed: masteryTrackSchema,
    }),
    /** The wing-tip lasers come with this rank of the damage track (spec 20.6). */
    dualLaser: z.object({
      track: z.literal('damagePerSecond'),
      rank,
      badge: z.string().regex(/^[A-Z][A-Za-z]+$/),
      /** Where the wing beams leave the ship. */
      tip: shipPointSchema,
    }),
    /**
     * From this rank of the damage track the wing beams swing outward and
     * back through `angle` degrees over `time` seconds as a sweep powers
     * down, burning at a falling share and drawing no energy (owner, Stage 7).
     */
    rearSweep: z.object({ track: z.literal('damagePerSecond'), rank, angle: z.number().gt(0).max(180), time: positive }),
  }).refine((b) => b.rearSweep.rank >= b.dualLaser.rank, { error: 'the rear sweep needs the Dual Laser' }),
  ionPulse: z.object({
    stats: z.object({
      radius: masteryTrackSchema,
      expansionSpeed: masteryTrackSchema,
      damage: masteryTrackSchema,
      /** Pixels an enemy is pushed outward by the ring. */
      push: masteryTrackSchema,
      cooldown: masteryTrackSchema,
    }),
    /** Frequency Modulator top rank: the ring reaches `radius` pixels further. */
    wideRing: z.object({ track: z.literal('expansionSpeed'), rank, radius: positive }),
    /**
     * Ionizer top rank: a second ring at `share` of the damage and push,
     * `delay` seconds after the first ends, with `cooldownAdd` more cooldown.
     */
    secondary: z.object({ track: z.literal('damage'), rank, delay: positive, share: fraction, cooldownAdd: fraction }),
  }),
  starPower: z.object({
    stats: z.object({ damagePerSecond: masteryTrackSchema, auraRadius: masteryTrackSchema }),
  }),
  /** Shield Integrity Capacitor: shield HP, from seconds with the Shield power-up active. */
  capacitor: z.object({ stats: z.object({ shieldCapacity: masteryTrackSchema }) }),
  /** Shield Regulator: shield HP regained per second, from the shield HP regained. */
  regulator: z.object({ stats: z.object({ shieldRegen: masteryTrackSchema }) }),
  /** Rear Jets (Endless only): top speed and thrust factor, from seconds of thrust. */
  rearJets: z.object({ stats: z.object({ speedFactor: masteryTrackSchema }) }),
});

export type ArsenalRules = z.infer<typeof arsenalFileSchema>;
export type MasteryTrack = z.infer<typeof masteryTrackSchema>;
