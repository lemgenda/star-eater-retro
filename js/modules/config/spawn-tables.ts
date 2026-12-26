/**
 * The spawn tables as the game runs them, derived once from the data
 * files: the campaign table from data/game.json and the Endless table from
 * data/endless.json (design Section 9). Santa Adventure takes the Endless
 * table without its upgrades. Every item takes its cooldown and
 * recovery from its rarity in the one rarity table,
 * `collectables.rarities` in game.json, extended past rarity 8 by
 * `collectables.rarityFit`. An Endless item without a collectable kind is
 * left out; every ship component's collectable is added, its rarity
 * rising with each upgrade (see endless/components.ts).
 */
import { SANTA_2026 } from '../../../shared/santa-season-2026.ts';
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
  /** Santa Adventure: the Endless table without upgrades, with lives and the items of the season. */
  readonly santa: SpawnTable;
}

const isCollectableKind = (key: string): key is CollectableKind => (COLLECTABLE_KINDS as readonly string[]).includes(key);

/** The rarity table and the fit that extends it past its last row. */
export type RarityRules = Pick<GameRules['collectables'], 'rarities' | 'rarityFit'>;

const row = (rarities: RarityTable, r: number) => rarities[String(r) as keyof RarityTable];

/**
 * Cooldown and recovery for a decimal rarity (spec 20.8, P-10). Whole
 * rarities 1 to 8 read the table; between two rows both values are
 * interpolated in log space; above the fit's start, cooldown follows the
 * power fit and recovery is the fit's product over the cooldown.
 */
export function rarityTiming(rules: RarityRules, rarity: number): { cooldown: number; recovery: number } {
  const fit = rules.rarityFit;
  if (rarity > fit.fromRarity) {
    const cooldown = fit.cooldown * (rarity / fit.fromRarity) ** fit.exponent;
    return { cooldown, recovery: fit.product / cooldown };
  }
  const clamped = Math.max(1, rarity);
  const low = Math.floor(clamped);
  const a = row(rules.rarities, low);
  if (low === clamped) return { cooldown: a.cooldown, recovery: a.recovery };
  const b = row(rules.rarities, low + 1);
  const f = clamped - low;
  const logLerp = (x: number, y: number): number => Math.exp(Math.log(x) + (Math.log(y) - Math.log(x)) * f);
  return { cooldown: logLerp(a.cooldown, b.cooldown), recovery: logLerp(a.recovery, b.recovery) };
}

/** A table item for `rarity` (decimals allowed), with its cooldown and recovery. */
export function rarityItem(rules: RarityRules, rarity: number, fromLevel: number): SpawnTableItem {
  return { rarity, ...rarityTiming(rules, rarity), fromLevel };
}

export function buildSpawnTables(rules: GameRules, endless: EndlessRules): SpawnTables {
  const rarities = rules.collectables;
  const c = rules.collectables.spawnTable;
  const campaignItems = SPAWN_TABLE_KINDS.map((kind) => {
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
  // The two items of the season roll with the rarity the calendar gives them (spawn-item.ts).
  const seasonal = [
    ['redRocket', rarityItem(rarities, SANTA_2026.extraLifeRarity, 1)],
    ['present', rarityItem(rarities, SANTA_2026.presentsRarityAtStart, 1)],
    ['nickToken', rarityItem(rarities, SANTA_2026.identityTokenRarity, 1)],
  ] as const;
  const santaEntries = [...listed.filter(([kind]) => kind !== 'alienLaser'), ...seasonal];
  const timing = { spawnTime: endless.spawnTable.spawnTime, maxSpawn: endless.spawnTable.maxSpawn, baseChance: c.baseChance, spread: c.spread };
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
      ...timing,
      kinds: entries.map(([kind]) => kind),
      items: Object.fromEntries(entries),
    },
    santa: {
      ...timing,
      kinds: santaEntries.map(([kind]) => kind),
      items: Object.fromEntries(santaEntries),
    },
  };
}
