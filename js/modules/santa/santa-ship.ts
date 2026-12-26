/**
 * The ship of a Santa Adventure run: every part has the skill level of the
 * day, since no upgrade can be picked up. Fitting it fills the ship.
 */
import { newHealthPool } from '../combat/health-pool.ts';
import { COMPONENT_IDS } from '../config/endless-schema.ts';
import { valueAt } from '../endless/components.ts';
import { fitShieldMastery } from '../endless/ship-mastery.ts';
import type { World } from '../world/types.ts';
import type { SantaEntry, SantaSeason } from './santa-season.ts';

/** Take the values of `season`; a new skill level refits and refills the ship. */
export function applySantaSeason(world: World, season: SantaSeason): void {
  const { run, config } = world;
  const refit = run.santa?.skill !== season.skill;
  run.santa = { ...season };
  if (!refit) return;
  const parts = config.endless.components;
  for (const id of COMPONENT_IDS) run.components[id] = Math.round((parts[id].steps * season.skill) / config.arsenal.masteryRanks);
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

/** Begin or go on with a Santa Adventure run: a whole ship, and the lives and Presents the server keeps. */
export function enterSanta(world: World, entry: SantaEntry): void {
  const { skill, presentRarity, nickTokenRarity } = entry;
  world.run.santa = null;
  applySantaSeason(world, { skill, presentRarity, nickTokenRarity });
  world.player.lives = entry.lives;
  world.run.score = entry.presents;
  world.run.bestScore = entry.presents;
}
