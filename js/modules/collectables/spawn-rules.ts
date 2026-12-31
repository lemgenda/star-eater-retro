/**
 * Spawn table eligibility rules. An item takes part in a turn's roll only
 * when every shared rule and every rule listed for its kind holds, so an
 * item never appears when it cannot help (design Section 9). New
 * conditions are added here as rules; the spawn table itself never changes.
 */
import { TOKEN_MAX, type TokenKind } from '../../../shared/progress-contract.ts';
import { canRepairHull, canUpgradeHull, canUpgradeShield } from '../combat/health-pool.ts';
import type { CollectableKind } from '../config/schemas.ts';
import { componentOf, isMaxed } from '../endless/components.ts';
import { canGrowEnergy, isEnergyFull } from '../weapons/energy-cell.ts';
import { canGrowMagazine, isMagazineFull } from '../weapons/magazine.ts';
import type { World } from '../world/types.ts';
import { spawnItem as item } from './spawn-item.ts';

const WINGMEN_CALLS: ReadonlySet<CollectableKind> = new Set(['berserkerSupport', 'sentinelSupport', 'pirateSupport']);

export type SpawnRule = (world: World, kind: CollectableKind) => boolean;

const reachedLevel: SpawnRule = (world, kind) => world.run.level >= (item(world, kind)?.fromLevel ?? Infinity);

const cooledDown: SpawnRule = (world, kind) =>
  (world.run.spawnTable.clocks[kind]?.sinceSpawn ?? 0) >= (item(world, kind)?.cooldown ?? Infinity);

const notPending: SpawnRule = (world, kind) => !world.run.spawnTable.pending.some((p) => p.kind === kind);

const notOnField: SpawnRule = (world, kind) => !world.collectables.some((c) => c.kind === kind && !c.dead);

/** Rules every spawn table item must pass. */
export const SHARED_SPAWN_RULES: readonly SpawnRule[] = [reachedLevel, cooledDown, notPending, notOnField];

/** Bullets only help while the magazine has room. */
const magazineHasRoom: SpawnRule = (world) => world.run.arsenal.capacity > 0 && !isMagazineFull(world);

/** Ammo Storage only helps below the maximum magazine. */
const magazineCanGrow: SpawnRule = (world) => canGrowMagazine(world);

/** A Battery Pack only helps while the energy cell has room. */
const energyHasRoom: SpawnRule = (world) => world.run.arsenal.energyCapacity > 0 && !isEnergyFull(world);

/** A BatteryBank only helps below the maximum cell. */
const energyCanGrow: SpawnRule = (world) => canGrowEnergy(world);

/** A Welding Set only helps a damaged hull. */
const hullDamaged: SpawnRule = (world) => world.player.health !== null && canRepairHull(world.player.health);

/** A Hull Plate only helps below the maximum hull. */
const hullCanGrow: SpawnRule = (world) =>
  world.player.health !== null && canUpgradeHull(world.player.health, world.config.endless);

/** A Shield Upgrade only helps below its capacity or regeneration cap. */
const shieldCanGrow: SpawnRule = (world) =>
  world.player.health !== null && canUpgradeShield(world.player.health, world.config.endless);

/** A token drops only where the account may hold it, and while it holds fewer than the maximum. */
const tokenHasRoom = (token: TokenKind): SpawnRule => (world) => {
  const held = world.run.tokens?.[token];
  return held !== undefined && held < TOKEN_MAX[token];
};

/** A ship component's collectable stops spawning once the component is at its maximum (spec 20.3). */
const componentCanRise: SpawnRule = (world, kind) => {
  const part = componentOf(world.config.endless, kind);
  return part !== undefined && !isMaxed(world, part);
};

/** The Alien Laser: once a run, in Endless, from its Structural Integrity level (spec 20.5). */
const alienLaserDue: SpawnRule = (world) => {
  const unlock = world.config.arsenal.noseBeam.unlock;
  return world.run.mode === 'endless' && !world.run.arsenal.alienLaser && world.run.components.structuralIntegrity >= unlock.structuralIntegrityLevel;
};

/** Energy only helps a ship that can fire the beam. */
const beamUnlocked: SpawnRule = (world) => world.run.mode !== 'endless' || world.run.arsenal.alienLaser;

/** A spare life only helps below the maximum; the campaign lets the rocket pass by. */
const livesHaveRoom: SpawnRule = (world) => world.run.santa === null || world.player.lives < world.config.rules.player.maxLives;

/** One team of wingmen at a time, and one call on the field. */
const noWingmen: SpawnRule = (world) =>
  world.wingmen.length === 0 && !world.collectables.some((c) => !c.dead && WINGMEN_CALLS.has(c.kind));

/** Extra rules for single kinds. */
const KIND_SPAWN_RULES: Readonly<Partial<Record<CollectableKind, readonly SpawnRule[]>>> = {
  redRocket: [livesHaveRoom],
  santaLife: [livesHaveRoom],
  bullet: [magazineHasRoom],
  bulletPack: [magazineHasRoom],
  ammoStorage: [magazineCanGrow],
  batteryPack: [beamUnlocked, energyHasRoom],
  alienLaser: [alienLaserDue],
  batteryBank: [energyCanGrow],
  weldingSet: [hullDamaged],
  hullPlate: [hullCanGrow],
  shieldUpgrade: [shieldCanGrow],
  saveToken: [tokenHasRoom('save')],
  loadToken: [tokenHasRoom('load')],
  pilotToken: [tokenHasRoom('pilot')],
  berserkerSupport: [noWingmen],
  sentinelSupport: [noWingmen],
  pirateSupport: [noWingmen],
};

/** The kind rules in force: in Endless a component's collectable answers to its component alone. */
function kindRules(world: World, kind: CollectableKind): readonly SpawnRule[] {
  if (world.run.mode === 'endless' && componentOf(world.config.endless, kind) !== undefined) return [componentCanRise];
  return KIND_SPAWN_RULES[kind] ?? [];
}

/**
 * Whether a queued winner may still appear when its delay runs out: none
 * of its kind is on the field and its kind rules still hold (the magazine
 * may have filled, or the hull been repaired, while it waited).
 */
export function stillHelps(world: World, kind: CollectableKind): boolean {
  const extra = kindRules(world, kind);
  return notOnField(world, kind) && extra.every((rule) => rule(world, kind));
}

export function passesSpawnRules(world: World, kind: CollectableKind): boolean {
  const extra = kindRules(world, kind);
  return SHARED_SPAWN_RULES.every((rule) => rule(world, kind)) && extra.every((rule) => rule(world, kind));
}
