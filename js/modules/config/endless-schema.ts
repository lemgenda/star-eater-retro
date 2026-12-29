/**
 * Schema for data/endless.json: the Endless Mode survival model (shield and
 * hull), damage taken, sectors, scrap drops, Endless collectables (their
 * rarity; the rarity table and the pickup amounts are in game.json) and run perks (design: docs/endless-evolution-design.md,
 * Sections 2, 5, 8 and 9).
 */
import * as z from 'zod';
import { fraction, nonNegative, positive, rarityLevel } from './schema-primitives.ts';
import { collectableKindSchema } from './schemas.ts';

/** Supplies that give at least a share of what a Survival ship can hold. */
const SUPPLY_IDS = ['weldingSet', 'bulletPack', 'batteryPack'] as const;
export type SupplyId = (typeof SUPPLY_IDS)[number];

/** Collectable components of the ship (spec 20.3), in display order. */
export const COMPONENT_IDS = [
  'structuralIntegrity',
  'armourPlating',
  'shieldGenerators',
  'maneuveringThrusters',
  'ammoMagazine',
  'energyCell',
] as const;
export type ComponentId = (typeof COMPONENT_IDS)[number];

/** Highest decimal rarity a component may reach (spec 20.3 tops out at 15). */
const RARITY_CEILING = 20;

/**
 * A collectable component: its value runs from `base` at level 0 to `max`
 * at level `steps`, one level per eligible pickup of `collectable`. The
 * k-th upgrade has a rarity between `rarity[0]` and `rarity[1]`. `whole`
 * values round half up (capacities, hull points; spec 20.8, P-06).
 */
const componentDef = z
  .object({
    base: nonNegative,
    max: positive,
    steps: z.int().min(1),
    rarity: z.tuple([z.number().min(1).max(RARITY_CEILING), z.number().min(1).max(RARITY_CEILING)]),
    collectable: collectableKindSchema,
    whole: z.boolean(),
  })
  .refine((c) => c.max > c.base && c.rarity[1] >= c.rarity[0], { error: 'component range runs backwards' });

export const PERK_IDS = ['salvager', 'capacitor', 'plating', 'magnet', 'quartermaster'] as const;
export type PerkId = (typeof PERK_IDS)[number];
/** Why a perk choice is offered: at the start of Endless Mode or after a big boss. */
export type PerkOfferReason = 'endlessStart' | 'boss';

/**
 * An Endless collectable: its rarity and whether it is a consumable (the
 * Quartermaster perk makes consumables commoner).
 */
const endlessItem = z.object({ rarity: rarityLevel, consumable: z.boolean().optional() });

/** Missions of a level without bosses (spec 13.2), in display order. */
export const FIELD_MISSION_IDS = ['killAll', 'hunt', 'survive', 'waves'] as const;
export type FieldMissionId = (typeof FIELD_MISSION_IDS)[number];

/** A goal that grows without a limit: `start` at the first Endless level, `step` more after every `every` levels. */
const growingGoal = z.object({ start: z.int().min(1), step: z.int().min(0), every: z.int().min(1) });
export type GrowingGoal = z.infer<typeof growingGoal>;

export const endlessFileSchema = z.object({
  components: z
    .object(Object.fromEntries(COMPONENT_IDS.map((id) => [id, componentDef])) as Record<ComponentId, typeof componentDef>)
    .refine((c) => new Set(Object.values(c).map((d) => d.collectable)).size === COMPONENT_IDS.length, {
      error: 'two components share a collectable',
    }),
  shield: z
    .object({
      start: positive,
      max: positive,
      regen: positive,
      upgradeStep: positive,
      regenStep: positive,
      maxRegen: positive,
      /** Shield HP one Star Energy restores, never beyond the maximum (P-09). */
      starEnergyRestore: positive,
    })
    .refine((s) => s.max >= s.start && s.maxRegen >= s.regen, { error: 'maximum below start' }),
  hull: z
    .object({ start: positive, max: positive, plateStep: positive, weldRepair: positive })
    .refine((h) => h.max >= h.start, { error: 'max below start' }),
  /** The least a supply gives, as a share of the hull, magazine or energy cell. */
  supplyShares: z.record(z.enum(SUPPLY_IDS), fraction),
  damage: z
    .object({
      contact: positive,
      contactGrace: nonNegative,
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
  /** What clears an Endless level without bosses (spec 13.2). */
  missions: z.object({
    /** The mission of the first Endless level; the others are drawn at random. */
    first: z.enum(FIELD_MISSION_IDS),
    /** Kills of any kind. */
    killAll: growingGoal,
    /** Kills of the target type, which makes up `huntTargetShare` of the enemies. */
    hunt: growingGoal,
    huntTargetShare: fraction,
    /** Seconds. */
    survive: growingGoal,
    waves: growingGoal,
    waveSize: growingGoal,
    /** The pause between two waves; every `supplyEvery` s the supplies that help appear. */
    recharge: z.object({ seconds: positive, supplyEvery: positive, supplies: z.array(collectableKindSchema).min(1) }),
  }),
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
    bullet: endlessItem,
    batteryPack: endlessItem,
    bulletPack: endlessItem,
    starEnergy: endlessItem,
    /** Account tokens (accounts design Section 6.2); they spawn only for signed-in Aces. */
    saveToken: endlessItem,
    loadToken: endlessItem,
    /** The beam's one-time unlock (spec 20.5); eligible from its Structural Integrity level. */
    alienLaser: endlessItem,
    /** Wingmen (data/wingmen.json). */
    berserkerSupport: endlessItem,
    sentinelSupport: endlessItem,
    pirateSupport: endlessItem,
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
});

export type EndlessRules = z.infer<typeof endlessFileSchema>;
