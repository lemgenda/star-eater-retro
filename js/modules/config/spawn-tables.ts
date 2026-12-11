/**
 * The two spawn tables as the game runs them, derived once from the data
 * files: the campaign table from data/game.json and the Endless table from
 * data/endless.json (design Section 9), whose items take their cooldown and
 * recovery from the rarity table. An Endless item whose collectable does
 * not exist yet (energy, phase 5) is left out until it does.
 */
import type { EndlessRules } from './endless-schema.ts';
import { COLLECTABLE_KINDS, SPAWN_TABLE_KINDS, type CollectableKind, type GameRules } from './schemas.ts';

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

export function buildSpawnTables(rules: GameRules, endless: EndlessRules): SpawnTables {
  const c = rules.collectables.spawnTable;
  const campaign: SpawnTable = {
    spawnTime: c.spawnTime,
    maxSpawn: c.maxSpawn,
    baseChance: c.baseChance,
    spread: c.spread,
    kinds: SPAWN_TABLE_KINDS,
    items: c.items,
  };
  const entries = Object.entries(endless.collectables).flatMap(([key, item]) => {
    if (!isCollectableKind(key)) return [];
    const r = endless.rarities[String(item.rarity) as keyof EndlessRules['rarities']];
    return [[key, { rarity: item.rarity, cooldown: r.cooldown, recovery: r.recovery, fromLevel: 1 }] as const];
  });
  return {
    campaign,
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
