/**
 * What a kill does in Endless Mode (design Sections 5.4 and 9): it counts
 * toward the mission that asks for it, extends the no-damage streak that awards a
 * Purple Star, and may drop scrap that goes straight into the magazine or
 * the energy cell.
 */
import { addEnergy, isEnergyFull } from '../weapons/energy-cell.ts';
import { addBullets, isMagazineFull } from '../weapons/magazine.ts';
import type { EnemyState, World } from '../world/types.ts';
import { countMissionKill } from './mission-flow.ts';
import { perkBonus } from './perks.ts';

export function onEndlessKill(world: World, enemy: EnemyState): void {
  const run = world.run;
  const rules = world.config.endless;
  countMissionKill(world, enemy);
  run.pilot.log.kills += 1;
  run.streak += 1;
  if (run.streak % rules.purpleStreak === 0) run.purpleDue += 1;
  // Salvager raises both scrap chances (design Section 8).
  const salvage = 1 + perkBonus(world, 'salvager');
  const bullet = rules.drops.bullet;
  if (run.arsenal.capacity > 0 && !isMagazineFull(world) && world.rng.chance(Math.min(1, bullet.chance * salvage))) {
    addBullets(world, bullet.amount);
    world.events.enqueue('scrap:collected', { kind: 'bullet', from: { ...enemy.pos } });
  }
  const energy = rules.drops.energy;
  if (run.arsenal.energyCapacity > 0 && !isEnergyFull(world) && world.rng.chance(Math.min(1, energy.chance * salvage))) {
    addEnergy(world, energy.amount);
    world.events.enqueue('scrap:collected', { kind: 'energy', from: { ...enemy.pos } });
  }
}
