/**
 * Spawn table eligibility rules. An item takes part in a turn's roll only
 * when every shared rule and every rule listed for its kind holds, so an
 * item never appears when it cannot help (design Section 9). New
 * conditions are added here as rules; the spawn table itself never changes.
 */
import { TOKEN_MAX } from '../../../shared/progress-contract.ts';
import { canRechargeShield, canRepairHull } from '../combat/health-pool.ts';
import { canRaise, endlessComponent } from '../endless/components.ts';
import type { CollectableKind } from '../config/schemas.ts';
import { canGrowEnergy, isEnergyFull } from '../weapons/energy-cell.ts';
import { canGrowMagazine, isMagazineFull } from '../weapons/magazine.ts';
import type { World } from '../world/types.ts';

export type SpawnRule = (world: World, kind: CollectableKind) => boolean;

import { spawnItem as item } from './spawn-item.ts';

const reachedLevel: SpawnRule = (world, kind) => world.run.level >= (item(world, kind)?.fromLevel ?? Infinity);

const cooledDown: SpawnRule = (world, kind) =>
  (world.run.spawnTable.clocks[kind]?.sinceSpawn ?? 0) >= (item(world, kind)?.cooldown ?? Infinity);

const notPending: SpawnRule = (world, kind) => !world.run.spawnTable.pending.some((p) => p.kind === kind);

const notOnField: SpawnRule = (world, kind) => !world.collectables.some((c) => c.kind === kind && !c.dead);

/** An Endless component's collectable spawns only while the component can rise (spec 20.3). */
const componentOpen: SpawnRule = (world, kind) => {
  const id = endlessComponent(world, kind);
  return id === undefined || canRaise(world, id);
};

/** Rules every spawn table item must pass. */
export const SHARED_SPAWN_RULES: readonly SpawnRule[] = [reachedLevel, cooledDown, notPending, notOnField, componentOpen];

/** Bullets only help while the magazine has room. */
const magazineHasRoom: SpawnRule = (world) => world.run.arsenal.capacity > 0 && !isMagazineFull(world);

/** Campaign Ammo Storage only helps below the maximum magazine (in Endless it is a component). */
const magazineCanGrow: SpawnRule = (world) => world.run.mode === 'endless' || canGrowMagazine(world);

/** A Battery Pack only helps while the energy cell has room. */
const energyHasRoom: SpawnRule = (world) => world.run.arsenal.energyCapacity > 0 && !isEnergyFull(world);

/** A campaign BatteryBank only helps below the maximum cell (in Endless it is a component). */
const energyCanGrow: SpawnRule = (world) => world.run.mode === 'endless' || canGrowEnergy(world);

/** A Welding Set only helps a damaged hull. */
const hullDamaged: SpawnRule = (world) => world.player.health !== null && canRepairHull(world.player.health);

/** Star Energy only helps a shield below its capacity. */
const shieldDrained: SpawnRule = (world) => world.player.health !== null && canRechargeShield(world.player.health);

/** A token drops only where the account may hold it, and while it holds fewer than the maximum. */
const tokenHasRoom: SpawnRule = (world, kind) => {
  const tokens = world.run.tokens;
  if (tokens === null) return false;
  return (kind === 'saveToken' ? tokens.save : tokens.load) < TOKEN_MAX;
};

/** Extra rules for single kinds. */
const KIND_SPAWN_RULES: Readonly<Partial<Record<CollectableKind, readonly SpawnRule[]>>> = {
  bullet: [magazineHasRoom],
  bulletPack: [magazineHasRoom],
  ammoStorage: [magazineCanGrow],
  batteryPack: [energyHasRoom],
  batteryBank: [energyCanGrow],
  weldingSet: [hullDamaged],
  starEnergy: [shieldDrained],
  saveToken: [tokenHasRoom],
  loadToken: [tokenHasRoom],
};

/**
 * Whether a queued winner may still appear when its delay runs out: none
 * of its kind is on the field and its kind rules still hold (the magazine
 * may have filled, or the hull been repaired, while it waited).
 */
export function stillHelps(world: World, kind: CollectableKind): boolean {
  const extra = KIND_SPAWN_RULES[kind] ?? [];
  return notOnField(world, kind) && componentOpen(world, kind) && extra.every((rule) => rule(world, kind));
}

export function passesSpawnRules(world: World, kind: CollectableKind): boolean {
  const extra = KIND_SPAWN_RULES[kind] ?? [];
  return SHARED_SPAWN_RULES.every((rule) => rule(world, kind)) && extra.every((rule) => rule(world, kind));
}
