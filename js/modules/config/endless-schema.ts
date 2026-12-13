/**
 * Schema for data/endless.json: the Endless Mode survival model (shield and
 * hull), damage taken, sectors, scrap drops, Endless collectables (their
 * rarity; the rarity table and the pickup amounts are in game.json) and run perks (design: docs/endless-evolution-design.md,
 * Sections 2, 5, 8 and 9).
 */
import * as z from 'zod';
import { collectableKindSchema } from './schemas.ts';
import { fraction, nonNegative, positive, rarityLevel } from './schema-primitives.ts';

export const PERK_IDS = ['salvager', 'capacitor', 'plating', 'magnet', 'quartermaster'] as const;
export type PerkId = (typeof PERK_IDS)[number];
/** Why a perk choice is offered: at the start of Endless Mode or after a mini-boss. */
export type PerkOfferReason = 'endlessStart' | 'miniBoss';

/** Ship components an Endless run raises with pickups (spec 20.3); the keys of `components` in endless.json. */
export const COMPONENT_IDS = [
  'structuralIntegrity',
  'armourPlating',
  'shieldGenerators',
  'maneuveringThrusters',
  'ammoMagazine',
  'energyCell',
  'alienLaser',
] as const;
export type ComponentId = (typeof COMPONENT_IDS)[number];
export const componentIdSchema = z.enum(COMPONENT_IDS);

/**
 * One component: its value is `base + step * level` for level 0 to
 * `levels`; each pickup of `collectable` raises the level by one. Upgrade
 * `k` of `levels` spawns at a rarity running from `rarity.min` to
 * `rarity.max` (spec 20.3). `requires`: another component's level before
 * this one may spawn.
 */
const componentSchema = z
  .object({
    collectable: collectableKindSchema,
    base: nonNegative,
    step: positive,
    levels: z.int().min(1),
    rarity: z.object({ min: z.number().min(1), max: z.number().min(1) }),
    requires: z.object({ component: componentIdSchema, level: z.int().min(1) }).optional(),
  })
  .refine((c) => c.rarity.max >= c.rarity.min, { error: 'rarity max below min' });

/**
 * An Endless collectable: its rarity and whether it is a consumable (the
 * Quartermaster perk makes consumables commoner).
 */
const endlessItem = z.object({ rarity: rarityLevel, consumable: z.boolean().optional() });

export const endlessFileSchema = z.object({
  shield: z
    .object({
      start: positive,
      max: positive,
      regen: positive,
      upgradeStep: positive,
      regenStep: positive,
      maxRegen: positive,
    })
    .refine((s) => s.max >= s.start && s.maxRegen >= s.regen, { error: 'maximum below start' }),
  /** The hull's size is the Structural Integrity component; a Welding Set repairs `weldShare` of it. */
  hull: z.object({ weldShare: fraction }),
  /** Share of the shield's capacity one Star Energy restores. */
  starEnergyShare: fraction,
  damage: z
    .object({
      contact: positive,
      contactGrace: nonNegative,
      /** The least a hit on the hull costs after Armour Plating (D-05). */
      minHull: positive,
      bullet: positive,
      heavy: positive,
      beamPerSecond: positive,
      bossMin: positive,
      bossMax: positive,
      growthPerSector: nonNegative,
    })
    .refine((d) => d.bossMax >= d.bossMin, { error: 'bossMax below bossMin' }),
  enemyHpGrowthPerSector: nonNegative,
  /** After `fromSector`, enemy HP grows at `share` of `enemyHpGrowthPerSector`. */
  enemyHpGrowthLate: z.object({ fromSector: z.int().min(1), share: fraction }),
  /** Share of a boss's maximum HP one Azure Bomb removes. */
  azureBombBossShare: fraction,
  /** A sector clears at `quotaPerEnemy` kills per enemy in its wave, or after `survivalFallback` s. */
  sector: z.object({ survivalFallback: positive, quotaPerEnemy: positive }),
  drops: z.object({
    bullet: z.object({ chance: fraction, amount: z.int().min(1) }),
    energy: z.object({ chance: fraction, amount: z.int().min(1) }),
  }),
  /** Kills without taking damage that award a Purple Star. */
  purpleStreak: z.int().min(1),
  spawnTable: z.object({ spawnTime: positive, maxSpawn: z.int().min(1) }),
  collectables: z.object({
    greenStar: endlessItem,
    blueStar: endlessItem,
    weldingSet: endlessItem,
    starEnergy: endlessItem,
    bullet: endlessItem,
    batteryPack: endlessItem,
    bulletPack: endlessItem,
    /** Account tokens (accounts design Section 6.2); they spawn only for signed-in Aces. */
    saveToken: endlessItem,
    loadToken: endlessItem,
  }),
  components: z
    .object(Object.fromEntries(COMPONENT_IDS.map((id) => [id, componentSchema])) as Record<ComponentId, typeof componentSchema>)
    .refine((c) => new Set(Object.values(c).map((x) => x.collectable)).size === COMPONENT_IDS.length, {
      error: 'two components share a collectable',
    }),
  perks: z.object({
    choices: z.int().min(1),
    /** Also offer a choice when an Endless run starts at its first level. */
    atStart: z.boolean(),
    list: z
      /** `maxPicks`: picks after which the perk adds nothing more and is no longer offered. */
      .array(z.object({ id: z.enum(PERK_IDS), value: positive, maxPicks: z.int().min(1) }))
      .refine((l) => new Set(l.map((p) => p.id)).size === l.length, { error: 'duplicate perk' }),
  }),
  /**
   * The one Endless run per player (spec 20.2). `resetMastery`: a new run
   * starts weapon mastery from zero (owner decision D-03); false keeps
   * the hangar's counters.
   */
  run: z.object({ resetMastery: z.boolean() }),
});

export type EndlessRules = z.infer<typeof endlessFileSchema>;
