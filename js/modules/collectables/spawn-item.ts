/**
 * The spawn table entry an item rolls with this run. The Quartermaster
 * perk (design Section 8) moves Endless consumables one rarity step
 * commoner per pick, down to rarity 1, taking that rarity's cooldown and
 * recovery from `endless.rarities`.
 */
import type { CollectableKind } from '../config/schemas.ts';
import type { SpawnTableItem } from '../config/spawn-tables.ts';
import type { EndlessRules } from '../config/endless-schema.ts';
import { perkBonus } from '../endless/perks.ts';
import type { World } from '../world/types.ts';

type RarityKey = keyof EndlessRules['rarities'];

export function spawnItem(world: World, kind: CollectableKind): SpawnTableItem | undefined {
  const base = world.config.spawnTables[world.run.mode].items[kind];
  if (base === undefined || world.run.mode !== 'endless') return base;
  const endless = world.config.endless;
  const steps = Math.round(perkBonus(world, 'quartermaster'));
  const entry = Object.entries(endless.collectables).find(([key]) => key === kind)?.[1];
  if (steps === 0 || entry?.consumable !== true) return base;
  const rarity = Math.max(1, base.rarity - steps);
  const r = endless.rarities[String(rarity) as RarityKey];
  return { ...base, rarity, cooldown: r.cooldown, recovery: r.recovery };
}
