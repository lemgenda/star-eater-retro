/**
 * What a kill does in Endless Mode (design Sections 5.4 and 9): it counts
 * toward the sector quota, extends the no-damage streak that awards a
 * Purple Star, and may drop scrap that goes straight into the magazine or
 * the energy cell.
 */
import { addEnergy, isEnergyFull } from '../weapons/energy-cell.ts';
import { addBullets, isMagazineFull } from '../weapons/magazine.ts';
import type { EnemyState, World } from '../world/types.ts';

export function onEndlessKill(world: World, enemy: EnemyState): void {
  const run = world.run;
  const rules = world.config.endless;
  if (run.plan.kind === 'normal') run.progress += 1;
  run.streak += 1;
  if (run.streak % rules.purpleStreak === 0) run.purpleDue += 1;
  const bullet = rules.drops.bullet;
  if (run.arsenal.capacity > 0 && !isMagazineFull(world) && world.rng.chance(bullet.chance)) {
    addBullets(world, bullet.amount);
    world.events.enqueue('scrap:collected', { kind: 'bullet', from: { ...enemy.pos } });
  }
  const energy = rules.drops.energy;
  if (run.arsenal.energyCapacity > 0 && !isEnergyFull(world) && world.rng.chance(energy.chance)) {
    addEnergy(world, energy.amount);
    world.events.enqueue('scrap:collected', { kind: 'energy', from: { ...enemy.pos } });
  }
}
