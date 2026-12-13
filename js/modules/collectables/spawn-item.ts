/**
 * The spawn table entry an item rolls with this run. The Quartermaster
 * perk (design Section 8) moves Endless consumables one rarity step
 * commoner per pick, down to rarity 1, taking that rarity's cooldown and
 * recovery from the rarity table (`collectables.rarities` in game.json).
 * A component's collectable rolls at the rarity of the component's next
 * upgrade (spec 20.3).
 */
import type { CollectableKind } from '../config/schemas.ts';
import { rarityItem, type SpawnTableItem } from '../config/spawn-tables.ts';
import { endlessComponent, nextRarity } from '../endless/components.ts';
import { perkBonus } from '../endless/perks.ts';
import type { World } from '../world/types.ts';

export function spawnItem(world: World, kind: CollectableKind): SpawnTableItem | undefined {
  const base = world.config.spawnTables[world.run.mode].items[kind];
  if (base === undefined || world.run.mode !== 'endless') return base;
  const rarities = world.config.rules.collectables;
  const part = endlessComponent(world, kind);
  if (part !== undefined) return rarityItem(rarities, nextRarity(world, part), base.fromLevel);
  const endless = world.config.endless;
  const steps = Math.round(perkBonus(world, 'quartermaster'));
  const entry = Object.entries(endless.collectables).find(([key]) => key === kind)?.[1];
  if (steps === 0 || entry?.consumable !== true) return base;
  return rarityItem(rarities, Math.max(1, base.rarity - steps), base.fromLevel);
}
