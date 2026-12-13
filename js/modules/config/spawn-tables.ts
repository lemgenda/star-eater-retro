/**
 * The two spawn tables as the game runs them, derived once from the data
 * files: the campaign table from data/game.json and the Endless table from
 * data/endless.json (design Section 9). Every item takes its cooldown and
 * recovery from its rarity in the one rarity table,
 * `collectables.rarities` in game.json. An Endless item without a
 * collectable kind is left out.
 */
import type { EndlessRules } from './endless-schema.ts';
import { COLLECTABLE_KINDS, SPAWN_TABLE_KINDS, type CollectableKind, type GameRules, type RarityTable } from './schemas.ts';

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

/** A table item for `rarity`, with that rarity's cooldown and recovery. */
export function rarityItem(rarities: RarityTable, rarity: number, fromLevel: number): SpawnTableItem {
  const r = rarities[String(rarity) as keyof RarityTable];
  return { rarity, cooldown: r.cooldown, recovery: r.recovery, fromLevel };
}

export function buildSpawnTables(rules: GameRules, endless: EndlessRules): SpawnTables {
  const { rarities, spawnTable: c } = rules.collectables;
  const campaignItems = SPAWN_TABLE_KINDS.map((kind) => {
    const item = c.items[kind];
    return [kind, rarityItem(rarities, item.rarity, item.fromLevel)] as const;
  });
  const entries = Object.entries(endless.collectables).flatMap(([key, item]) =>
    isCollectableKind(key) ? [[key, rarityItem(rarities, item.rarity, 1)] as const] : [],
  );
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
