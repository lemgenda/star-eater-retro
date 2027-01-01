/**
 * The spawn tables as the game runs them, derived once from the data
 * files: the campaign table from data/game.json and the Endless table from
 * data/endless.json (design Section 9). Santa Adventure takes the Endless
 * table without its upgrades. Every item takes its cooldown and
 * recovery from its rarity in the one rarity table,
 * `collectables.rarities` in game.json, extended past rarity 8 by
 * `collectables.rarityFit`. An Endless item without a collectable kind is
 * left out; every ship component's collectable is added, its rarity
 * rising with each upgrade (see endless/components.ts). What
 * `collectables.everyMode` lists is in all three. The Santa Life is in the
 * campaign only while the season runs.
 */
import { rarityTiming, type RarityRules } from '../../../shared/rarity.ts';
import { SANTA_2026 } from '../../../shared/santa-season-2026.ts';
import type { EndlessRules } from './endless-schema.ts';
import { COLLECTABLE_KINDS, SPAWN_TABLE_KINDS, type CollectableKind, type GameRules } from './schemas.ts';

export interface SpawnTableItem {
  readonly rarity: number;
  readonly cooldown: number;
  readonly recovery: number;
  readonly fromLevel: number;
  /** Found by playing on: its cooldown runs before the first one, instead of being over when the run begins. */
  readonly earned?: true;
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
  /** Santa Adventure: the Endless table without upgrades, with lives and the items of the season. */
  readonly santa: SpawnTable;
}

const isCollectableKind = (key: string): key is CollectableKind => (COLLECTABLE_KINDS as readonly string[]).includes(key);

/** A table item for `rarity` (decimals allowed), with its cooldown and recovery. */
export function rarityItem(rules: RarityRules, rarity: number, fromLevel: number): SpawnTableItem {
  return { rarity, ...rarityTiming(rules, rarity), fromLevel };
}

export function buildSpawnTables(rules: GameRules, endless: EndlessRules, santaSeason: boolean): SpawnTables {
  const rarities = rules.collectables;
  const c = rules.collectables.spawnTable;
  const campaignItems = SPAWN_TABLE_KINDS.filter((kind) => santaSeason || kind !== 'santaLife').map((kind) => {
    const item = c.items[kind];
    return [kind, rarityItem(rarities, item.rarity, item.fromLevel)] as const;
  });
  const listed = Object.entries(endless.collectables).flatMap(([key, item]) =>
    isCollectableKind(key) ? [[key, rarityItem(rarities, item.rarity, 1)] as const] : [],
  );
  // A component's collectable starts at the rarity of its first upgrade (spec 20.3).
  const parts = Object.values(endless.components).map(
    (part) => [part.collectable, rarityItem(rarities, part.rarity[0], 1)] as const,
  );
  const entries = [...listed, ...parts];
  // The items of the season roll with the rarity the calendar gives them (spawn-item.ts).
  const seasonal = [
    ['redRocket', rarityItem(rarities, SANTA_2026.extraLifeRarity, 1)],
    ['santaLife', rarityItem(rarities, SANTA_2026.santaLifeRarity, 1)],
    ['present', rarityItem(rarities, SANTA_2026.presentsRarityAtStart, 1)],
    ['nickToken', rarityItem(rarities, SANTA_2026.identityTokenRarity, 1)],
  ] as const;
  const santaEntries = [...listed.filter(([kind]) => kind !== 'alienLaser'), ...seasonal];
  const everyMode = Object.entries(rules.collectables.everyMode).flatMap(([kind, item]) =>
    isCollectableKind(kind) ? [[kind, { ...rarityItem(rarities, item.rarity, 1), earned: true }] as const] : [],
  );
  /** The kinds and items of a table, in roll order. */
  const listOf = (items: readonly (readonly [CollectableKind, SpawnTableItem])[]): Pick<SpawnTable, 'kinds' | 'items'> => {
    const all = [...items, ...everyMode];
    return { kinds: all.map(([kind]) => kind), items: Object.fromEntries(all) };
  };
  const timing = { spawnTime: endless.spawnTable.spawnTime, maxSpawn: endless.spawnTable.maxSpawn, baseChance: c.baseChance, spread: c.spread };
  return {
    campaign: {
      spawnTime: c.spawnTime,
      maxSpawn: c.maxSpawn,
      baseChance: c.baseChance,
      spread: c.spread,
      ...listOf(campaignItems),
    },
    endless: { ...timing, ...listOf(entries) },
    santa: { ...timing, ...listOf(santaEntries) },
  };
}
