/**
 * Spawn table eligibility rules. An item takes part in a turn's roll only
 * when every shared rule and every rule listed for its kind holds, so an
 * item never appears when it cannot help (design Section 9). New
 * conditions are added here as rules; the spawn table itself never changes.
 */
import { TOKEN_MAX } from '../../../shared/progress-contract.ts';
import { canRepairHull, canUpgradeHull, canUpgradeShield } from '../combat/health-pool.ts';
import type { CollectableKind } from '../config/schemas.ts';
import { canGrowEnergy, isEnergyFull } from '../weapons/energy-cell.ts';
import { canGrowMagazine, isMagazineFull } from '../weapons/magazine.ts';
import type { World } from '../world/types.ts';

export type SpawnRule = (world: World, kind: CollectableKind) => boolean;

import { spawnItem as item } from './spawn-item.ts';

export const reachedLevel: SpawnRule = (world, kind) => world.run.level >= (item(world, kind)?.fromLevel ?? Infinity);

export const cooledDown: SpawnRule = (world, kind) =>
  (world.run.spawnTable.clocks[kind]?.sinceSpawn ?? 0) >= (item(world, kind)?.cooldown ?? Infinity);

export const notPending: SpawnRule = (world, kind) => !world.run.spawnTable.pending.some((p) => p.kind === kind);

export const notOnField: SpawnRule = (world, kind) => !world.collectables.some((c) => c.kind === kind && !c.dead);

/** Rules every spawn table item must pass. */
export const SHARED_SPAWN_RULES: readonly SpawnRule[] = [reachedLevel, cooledDown, notPending, notOnField];

/** Bullets only help while the magazine has room. */
export const magazineHasRoom: SpawnRule = (world) => world.run.arsenal.capacity > 0 && !isMagazineFull(world);

/** Ammo Storage only helps below the maximum magazine. */
export const magazineCanGrow: SpawnRule = (world) => canGrowMagazine(world);

/** A Battery Pack only helps while the energy cell has room. */
export const energyHasRoom: SpawnRule = (world) => world.run.arsenal.energyCapacity > 0 && !isEnergyFull(world);

/** A BatteryBank only helps below the maximum cell. */
export const energyCanGrow: SpawnRule = (world) => canGrowEnergy(world);

/** A Welding Set only helps a damaged hull. */
export const hullDamaged: SpawnRule = (world) => world.player.health !== null && canRepairHull(world.player.health);

/** A Hull Plate only helps below the maximum hull. */
export const hullCanGrow: SpawnRule = (world) =>
  world.player.health !== null && canUpgradeHull(world.player.health, world.config.endless);

/** A Shield Upgrade only helps below its capacity or regeneration cap. */
export const shieldCanGrow: SpawnRule = (world) =>
  world.player.health !== null && canUpgradeShield(world.player.health, world.config.endless);

/** A token drops only where the account may hold it, and while it holds fewer than the maximum. */
export const tokenHasRoom: SpawnRule = (world, kind) => {
  const tokens = world.run.tokens;
  if (tokens === null) return false;
  return (kind === 'saveToken' ? tokens.save : tokens.load) < TOKEN_MAX;
};

/** Extra rules for single kinds. */
export const KIND_SPAWN_RULES: Readonly<Partial<Record<CollectableKind, readonly SpawnRule[]>>> = {
  bullet: [magazineHasRoom],
  bulletPack: [magazineHasRoom],
  ammoStorage: [magazineCanGrow],
  batteryPack: [energyHasRoom],
  batteryBank: [energyCanGrow],
  weldingSet: [hullDamaged],
  hullPlate: [hullCanGrow],
  shieldUpgrade: [shieldCanGrow],
  saveToken: [tokenHasRoom],
  loadToken: [tokenHasRoom],
};

export function passesSpawnRules(world: World, kind: CollectableKind): boolean {
  const extra = KIND_SPAWN_RULES[kind] ?? [];
  return SHARED_SPAWN_RULES.every((rule) => rule(world, kind)) && extra.every((rule) => rule(world, kind));
}
