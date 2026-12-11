/** Spawn table clocks: shared by the spawn table and the collectable factory. */
import { SPAWN_TABLE_KINDS, type CollectableKind, type SpawnTableKind } from '../config/schemas.ts';
import type { SpawnTableState } from '../world/types.ts';

export const isSpawnTableKind = (kind: CollectableKind): kind is SpawnTableKind =>
  (SPAWN_TABLE_KINDS as readonly CollectableKind[]).includes(kind);

/** Restart an item's cooldown and chance; every appearance counts, boss drops included. */
export function markAppeared(table: SpawnTableState, kind: SpawnTableKind): void {
  const clock = table.clocks[kind];
  clock.sinceSpawn = 0;
  clock.misses = 0;
}
