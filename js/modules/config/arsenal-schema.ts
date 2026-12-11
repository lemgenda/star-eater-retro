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
export const masteryTrackSchema = z
  .object({
    start: z.number().nonnegative(),
    best: z.number().nonnegative(),
    milestone: positive,
    badge: z.string().regex(/^[A-Z][A-Za-z]+$/).optional(),
  })
  .refine((t) => t.start !== t.best, { error: 'start and best must differ' });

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
    }),
    dualLaser: z.object({ milestone: positive, badge: z.string().regex(/^[A-Z][A-Za-z]+$/) }),
  }),
  ionPulse: z.object({ stats: z.object({ damage: masteryTrackSchema, radius: masteryTrackSchema }) }),
  starPower: z.object({
    stats: z.object({ damagePerSecond: masteryTrackSchema, auraRadius: masteryTrackSchema }),
  }),
});

export type ArsenalRules = z.infer<typeof arsenalFileSchema>;
export type MasteryTrack = z.infer<typeof masteryTrackSchema>;
