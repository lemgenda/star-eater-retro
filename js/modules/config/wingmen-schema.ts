/** Wingmen of Survival (data/wingmen.json): who comes, for how long and how strong. */
import * as z from 'zod';

export const WINGMAN_ROLES = ['berserker', 'sentinel', 'pirate'] as const;
export type WingmanRole = (typeof WINGMAN_ROLES)[number];

const positive = z.number().positive();
const share = z.number().min(0).max(1);

const role = z.object({
  count: z.int().min(1).max(3),
  /** Seconds of play they stay. */
  seconds: positive,
  /** Laser and Ion Pulse as well as the blaster. */
  allWeapons: z.boolean(),
  /** How far the pilot goes out of its way to avoid danger: 0 not at all, 1 always. */
  caution: share,
});

export const wingmenFileSchema = z.object({
  roles: z.object({ berserker: role, sentinel: role, pirate: role }),
  ship: z.object({
    /** Shield and hull, as a share of the player's largest. */
    healthShare: share,
    speed: positive,
    /** How quickly the ship takes up a new course, per second. */
    steering: positive,
    leaveSeconds: positive,
  }),
  /** Shares of the strength the player's own weapon has. */
  blaster: z.object({ damageShare: share, intervalFactor: positive, arc: positive }),
  laser: z.object({ damageShare: share, seconds: positive, rechargeSeconds: positive, overheatChance: share, overheatSeconds: positive }),
  ionPulse: z.object({ damageShare: share, radiusShare: share, cooldown: positive }),
  /** A Berserker flees below this share of its shield, and comes back with all of it. */
  retreat: z.object({ belowShield: share, shieldPerSecond: share, distance: positive }),
  /** A Sentinel stands this far from the player, against threats within `watch`. */
  guard: z.object({ distance: positive, watch: positive }),
  escort: z.object({ distance: positive }),
  /** A Pirate shoots only at what comes this close. */
  defend: z.object({ range: positive }),
});

export type WingmenRules = z.infer<typeof wingmenFileSchema>;
