/**
 * The spawn table entry an item rolls with this run. The Quartermaster
 * perk (design Section 8) moves Endless consumables one rarity step
 * commoner per pick, down to rarity 1, taking that rarity's cooldown and
 * recovery from the rarity table (`collectables.rarities` in game.json);
 * decimal rarities work the same way. A ship component's collectable
 * takes the rarity of the component's next upgrade (spec 20.3).
 */
import type { CollectableKind } from '../config/schemas.ts';
import { rarityItem, type SpawnTable, type SpawnTableItem } from '../config/spawn-tables.ts';
import { componentOf, nextRarity } from '../endless/components.ts';
import { perkBonus } from '../endless/perks.ts';
import type { World } from '../world/types.ts';

/** The table in use: the mode's own, or that of Santa Adventure. */
export const activeTable = (world: World): SpawnTable => world.config.spawnTables[world.run.santa === null ? world.run.mode : 'santa'];

/** The items of the season take the rarity of the day; without one they do not appear. */
function seasonalItem(world: World, base: SpawnTableItem, rarity: number | null): SpawnTableItem | undefined {
  return rarity === null ? undefined : rarityItem(world.config.rules.collectables, rarity, base.fromLevel);
}

export function spawnItem(world: World, kind: CollectableKind): SpawnTableItem | undefined {
  const base = activeTable(world).items[kind];
  if (base === undefined || world.run.mode !== 'endless') return base;
  const santa = world.run.santa;
  if (santa !== null && kind === 'present') return seasonalItem(world, base, santa.presentRarity);
  if (santa !== null && kind === 'nickToken') return seasonalItem(world, base, santa.nickTokenRarity);
  const endless = world.config.endless;
  const part = componentOf(endless, kind);
  if (part !== undefined) return rarityItem(world.config.rules.collectables, nextRarity(world, part), base.fromLevel);
  const steps = Math.round(perkBonus(world, 'quartermaster'));
  const entry = Object.entries(endless.collectables).find(([key]) => key === kind)?.[1];
  if (steps === 0 || entry?.consumable !== true) return base;
  return rarityItem(world.config.rules.collectables, Math.max(1, base.rarity - steps), base.fromLevel);
}
