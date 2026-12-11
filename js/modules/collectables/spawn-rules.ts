/**
 * Spawn table eligibility rules. An item takes part in a turn's roll only
 * when every shared rule and every rule listed for its kind holds. New
 * conditions (for example "not with a full magazine") are added here as
 * rules; the spawn table itself never changes.
 */
import type { SpawnTableKind } from '../config/schemas.ts';
import { canGrowMagazine, isMagazineFull } from '../weapons/magazine.ts';
import type { World } from '../world/types.ts';

export type SpawnRule = (world: World, kind: SpawnTableKind) => boolean;

const item = (world: World, kind: SpawnTableKind) => world.config.rules.collectables.spawnTable.items[kind];

export const reachedLevel: SpawnRule = (world, kind) => world.run.level >= item(world, kind).fromLevel;

export const cooledDown: SpawnRule = (world, kind) =>
  world.run.spawnTable.clocks[kind].sinceSpawn >= item(world, kind).cooldown;

export const notPending: SpawnRule = (world, kind) => !world.run.spawnTable.pending.some((p) => p.kind === kind);

export const notOnField: SpawnRule = (world, kind) => !world.collectables.some((c) => c.kind === kind && !c.dead);

/** Rules every spawn table item must pass. */
export const SHARED_SPAWN_RULES: readonly SpawnRule[] = [reachedLevel, cooledDown, notPending, notOnField];

/** A Bullet only helps while the magazine has room. */
export const magazineHasRoom: SpawnRule = (world) => world.run.arsenal.capacity > 0 && !isMagazineFull(world);

/** Ammo Storage only helps below the maximum magazine. */
export const magazineCanGrow: SpawnRule = (world) => canGrowMagazine(world);

/** Extra rules for single kinds. */
export const KIND_SPAWN_RULES: Readonly<Partial<Record<SpawnTableKind, readonly SpawnRule[]>>> = {
  bullet: [magazineHasRoom],
  ammoStorage: [magazineCanGrow],
};

export function passesSpawnRules(world: World, kind: SpawnTableKind): boolean {
  const extra = KIND_SPAWN_RULES[kind] ?? [];
  return SHARED_SPAWN_RULES.every((rule) => rule(world, kind)) && extra.every((rule) => rule(world, kind));
}
