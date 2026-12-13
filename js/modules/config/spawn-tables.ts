/**
 * The two spawn tables as the game runs them, derived once from the data
 * files: the campaign table from data/game.json and the Endless table from
 * data/endless.json (design Section 9). Every item takes its cooldown and
 * recovery from its rarity in the one rarity table,
 * `collectables.rarities` in game.json. An Endless item without a
 * collectable kind is left out. A component's collectable joins the
 * Endless table at the rarity of its first upgrade; the rarity of later
 * upgrades follows the run (`spawnItem`).
 *
 * Rarities need not be whole numbers (spec 20.3): between two entries of
 * the table, cooldown and recovery are linear (P-08); above 8, each step
 * adds `rarityOverflow.cooldownPerStep` seconds of cooldown and multiplies
 * recovery by `rarityOverflow.recoveryFactor` (P-07).
 */
import type { EndlessRules } from './endless-schema.ts';
import { COLLECTABLE_KINDS, SPAWN_TABLE_KINDS, type CollectableKind, type GameRules, type RarityTable } from './schemas.ts';

/** The rarity table and its rule above 8, from `collectables` in game.json. */
export type RarityRules = Pick<GameRules['collectables'], 'rarities' | 'rarityOverflow'>;

export interface SpawnTableItem {
  readonly rarity: number;
  readonly cooldown: number;
  readonly recovery: number;
  readonly fromLevel: number;
}

export interface SpawnTable {
  readonly spawnTime: number;
  readonly maxSpawn: number;
  readonly baseChance: number;
  readonly spread: number;
  /** The kinds in the table, in roll order. */
  readonly kinds: readonly CollectableKind[];
  readonly items: Readonly<Partial<Record<CollectableKind, SpawnTableItem>>>;
}

export interface SpawnTables {
  readonly campaign: SpawnTable;
  readonly endless: SpawnTable;
}

const isCollectableKind = (key: string): key is CollectableKind => (COLLECTABLE_KINDS as readonly string[]).includes(key);

const RARITY_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8'] as const satisfies readonly (keyof RarityTable)[];
const TOP_RARITY = RARITY_KEYS.length;

const entryAt = (rarities: RarityTable, whole: number) => rarities[RARITY_KEYS[whole - 1] ?? '1'];

/** Cooldown and recovery for any rarity of 1 or more; whole rarities 1 to 8 read the table as is. */
export function rarityTiming(rules: RarityRules, rarity: number): { readonly cooldown: number; readonly recovery: number } {
  const r = Math.max(1, rarity);
  if (r > TOP_RARITY) {
    const top = entryAt(rules.rarities, TOP_RARITY);
    const steps = r - TOP_RARITY;
    return {
      cooldown: top.cooldown + rules.rarityOverflow.cooldownPerStep * steps,
      recovery: top.recovery * rules.rarityOverflow.recoveryFactor ** steps,
    };
  }
  const low = Math.floor(r);
  const share = r - low;
  const a = entryAt(rules.rarities, low);
  if (share === 0) return { cooldown: a.cooldown, recovery: a.recovery };
  const b = entryAt(rules.rarities, low + 1);
  return { cooldown: a.cooldown + (b.cooldown - a.cooldown) * share, recovery: a.recovery + (b.recovery - a.recovery) * share };
}

/** A table item for `rarity`, with that rarity's cooldown and recovery. */
export function rarityItem(rules: RarityRules, rarity: number, fromLevel: number): SpawnTableItem {
  return { rarity, ...rarityTiming(rules, rarity), fromLevel };
}

/** Rarity of upgrade `k` of `n` (1-based) for a range: `min + (k - 1) / (n - 1) * (max - min)`, `min` when n is 1. */
export function upgradeRarity(range: { readonly min: number; readonly max: number }, k: number, n: number): number {
  if (n <= 1) return range.min;
  const step = Math.min(Math.max(k, 1), n) - 1;
  return range.min + (step / (n - 1)) * (range.max - range.min);
}

export function buildSpawnTables(rules: GameRules, endless: EndlessRules): SpawnTables {
  const rarity = rules.collectables;
  const c = rules.collectables.spawnTable;
  const campaignItems = SPAWN_TABLE_KINDS.map((kind) => {
    const item = c.items[kind];
    return [kind, rarityItem(rarity, item.rarity, item.fromLevel)] as const;
  });
  const consumables = Object.entries(endless.collectables).flatMap(([key, item]) =>
    isCollectableKind(key) ? [[key, rarityItem(rarity, item.rarity, 1)] as const] : [],
  );
  const parts = Object.values(endless.components).map(
    (part) => [part.collectable, rarityItem(rarity, upgradeRarity(part.rarity, 1, part.levels), 1)] as const,
  );
  const entries = [...consumables, ...parts];
  return {
    campaign: {
      spawnTime: c.spawnTime,
      maxSpawn: c.maxSpawn,
      baseChance: c.baseChance,
      spread: c.spread,
      kinds: SPAWN_TABLE_KINDS,
      items: Object.fromEntries(campaignItems),
    },
    endless: {
      spawnTime: endless.spawnTable.spawnTime,
      maxSpawn: endless.spawnTable.maxSpawn,
      baseChance: c.baseChance,
      spread: c.spread,
      kinds: entries.map(([kind]) => kind),
      items: Object.fromEntries(entries),
    },
  };
}
