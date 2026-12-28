/**
 * A ship with every part at one level: lent by Santa Adventure for the day, and
 * flown by beta testers. Fitting it fills the ship.
 */
import { newHealthPool } from '../combat/health-pool.ts';
import { COMPONENT_IDS } from '../config/endless-schema.ts';
import type { GameConfig } from '../config/game-config.ts';
import type { World } from '../world/types.ts';
import { valueAt, type ComponentLevels } from './components.ts';
import { fitShieldMastery } from './ship-mastery.ts';

/** `level` counts like the ranks of a mastery track: the last one is every part at its maximum. */
export const lentLevels = (config: GameConfig, level: number): ComponentLevels =>
  Object.fromEntries(COMPONENT_IDS.map((id) => [id, Math.round((config.endless.components[id].steps * level) / config.arsenal.masteryRanks)])) as ComponentLevels;

/** Call it once the run says what it is lent (`lentLevel`), which the shield follows. */
export function fitLentShip(world: World, level: number): void {
  const { run, config } = world;
  const parts = config.endless.components;
  run.components = lentLevels(config, level);
  const a = run.arsenal;
  a.capacity = valueAt(parts.ammoMagazine, run.components.ammoMagazine);
  a.bullets = a.capacity;
  a.energyCapacity = valueAt(parts.energyCell, run.components.energyCell);
  a.energy = a.energyCapacity;
  a.alienLaser = run.components.structuralIntegrity >= config.arsenal.noseBeam.unlock.structuralIntegrityLevel;
  const hullMax = valueAt(parts.structuralIntegrity, run.components.structuralIntegrity);
  const pool = newHealthPool(config.endless, { hullMax, shieldMax: 0, shieldRegen: 0 });
  fitShieldMastery(world, pool);
  pool.shield = pool.shieldMax;
  world.player.health = pool;
}

/** A beta tester's run: every part and weapon at `level`. */
export function flyTestShip(world: World, level: number): void {
  world.run.testShip = level;
  fitLentShip(world, level);
}
