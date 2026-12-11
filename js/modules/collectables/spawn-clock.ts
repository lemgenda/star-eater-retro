/** Spawn table clocks: shared by the spawn table and the collectable factory. */
import type { CollectableKind } from '../config/schemas.ts';
import type { SpawnTableState } from '../world/types.ts';

/** Restart an item's cooldown and chance; every appearance counts, boss drops included. */
export function markAppeared(table: SpawnTableState, kind: CollectableKind): void {
  const clock = table.clocks[kind];
  if (clock === undefined) return;
  clock.sinceSpawn = 0;
  clock.misses = 0;
}
