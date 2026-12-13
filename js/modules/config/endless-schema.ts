/**
 * Schema for data/endless.json: the Endless Mode survival model (shield and
 * hull), damage taken, sectors, scrap drops, Endless collectables (their
 * rarity; the rarity table and the pickup amounts are in game.json) and run perks (design: docs/endless-evolution-design.md,
 * Sections 2, 5, 8 and 9).
 */
import * as z from 'zod';
import { fraction, nonNegative, positive, rarityLevel } from './schema-primitives.ts';

export const PERK_IDS = ['salvager', 'capacitor', 'plating', 'magnet', 'quartermaster'] as const;
export type PerkId = (typeof PERK_IDS)[number];
/** Why a perk choice is offered: at the start of Endless Mode or after a mini-boss. */
export type PerkOfferReason = 'endlessStart' | 'miniBoss';

/**
 * An Endless collectable: its rarity and whether it is a consumable (the
 * Quartermaster perk makes consumables commoner).
 */
const endlessItem = z.object({ rarity: rarityLevel, consumable: z.boolean().optional() });

export const endlessFileSchema = z.object({
  /**
   * The Endless run (spec 20.2). `resetMastery`: mastery counters,
   * capacities and ship upgrades belong to the run and reset with it
   * (owner, D-03); false restores the hangar that keeps them for every run.
   */
  run: z.object({ resetMastery: z.boolean() }),
  shield: z
    .object({
      start: positive,
      max: positive,
      regen: positive,
      regenDelay: nonNegative,
      upgradeStep: positive,
      regenStep: positive,
      maxRegen: positive,
    })
    .refine((s) => s.max >= s.start && s.maxRegen >= s.regen, { error: 'maximum below start' }),
  hull: z
    .object({ start: positive, max: positive, plateStep: positive, weldRepair: positive })
    .refine((h) => h.max >= h.start, { error: 'max below start' }),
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
    bullet: endlessItem,
    ammoStorage: endlessItem,
    batteryPack: endlessItem,
    bulletPack: endlessItem,
    batteryBank: endlessItem,
    hullPlate: endlessItem,
    shieldUpgrade: endlessItem,
    /** Account tokens (accounts design Section 6.2); they spawn only for signed-in Aces. */
    saveToken: endlessItem,
    loadToken: endlessItem,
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
