/**
 * Component telemetry (prompt pack Stage 4, item 5): expected minutes of
 * Endless play for each component to reach its maximum, from the spawn
 * table model alone. It assumes every appearance is collected, so it is
 * the floor a player (or the scripted bot) can reach; a bot run that
 * misses pickups takes longer. Mastery goals are counted in the run from
 * Stage 6 on and are not modelled here.
 */
import { COMPONENT_IDS, type ComponentId } from '../../js/modules/config/endless-schema.ts';
import type { GameConfig } from '../../js/modules/config/game-config.ts';
import { rarityItem, upgradeRarity, type SpawnTable, type SpawnTableItem } from '../../js/modules/config/spawn-tables.ts';

/** Expected seconds between appearances of an item: its cooldown, then turns until a roll succeeds. */
export function appearanceInterval(table: SpawnTable, item: SpawnTableItem): number {
  let survive = 1;
  let turns = 0;
  for (let misses = 0; survive > 1e-9; misses++) {
    turns += survive;
    survive *= 1 - Math.min(1, table.baseChance + (item.recovery / 100) * misses);
  }
  return item.cooldown + turns * table.spawnTime;
}

/** Expected minutes for one component to go from level 0 to its maximum. */
function minutesToMax(config: GameConfig, id: ComponentId): number {
  const part = config.endless.components[id];
  const table = config.spawnTables.endless;
  let seconds = 0;
  for (let k = 1; k <= part.levels; k++) {
    seconds += appearanceInterval(table, rarityItem(config.rules.collectables, upgradeRarity(part.rarity, k, part.levels), 1));
  }
  return seconds / 60;
}

/** Minutes to the maximum for every component. */
export function componentTelemetry(config: GameConfig): Record<ComponentId, number> {
  return Object.fromEntries(COMPONENT_IDS.map((id) => [id, minutesToMax(config, id)])) as Record<ComponentId, number>;
}
