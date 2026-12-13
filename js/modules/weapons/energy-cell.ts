/**
 * Energy storage for the Nose Beam (design Sections 2.2, 3.1 and 9): the
 * Cosmic Horror grants the cell, BatteryBank pickups grow it, Battery Packs
 * and kill scrap fill it, and in Endless Mode the reactor regenerates it.
 * Every change emits `energy:changed`.
 */
import { capacityOf } from '../endless/components.ts';
import { perkBonus } from '../endless/perks.ts';
import type { World } from '../world/types.ts';

const energyRules = (world: World) => world.config.arsenal.noseBeam.energy;

function changed(world: World): void {
  const a = world.run.arsenal;
  world.events.enqueue('energy:changed', { energy: a.energy, capacity: a.energyCapacity });
}

export const isEnergyFull = (world: World): boolean => world.run.arsenal.energy >= world.run.arsenal.energyCapacity;

export const canGrowEnergy = (world: World): boolean => {
  const capacity = world.run.arsenal.energyCapacity;
  return capacity > 0 && capacity < energyRules(world).maxCapacity;
};

/** The Cosmic Horror's reward: a full cell of the unlock size. */
export function grantEnergyStorage(world: World): void {
  const a = world.run.arsenal;
  a.energyCapacity = Math.max(a.energyCapacity, energyRules(world).unlockCapacity);
  a.energy = a.energyCapacity;
  changed(world);
}

/** BatteryBank pickup: one bank step more, up to the maximum. */
export function growEnergy(world: World): void {
  const rules = energyRules(world);
  const a = world.run.arsenal;
  a.energyCapacity = Math.min(rules.maxCapacity, a.energyCapacity + rules.bankStep);
  changed(world);
}

/** Add energy, never beyond the cell's capacity. */
export function addEnergy(world: World, amount: number): void {
  const a = world.run.arsenal;
  a.energy = Math.min(a.energyCapacity, a.energy + amount);
  changed(world);
}

/** Draw up to `amount` energy; returns what was drawn. */
export function drawEnergy(world: World, amount: number): number {
  const a = world.run.arsenal;
  const drawn = Math.min(a.energy, amount);
  a.energy -= drawn;
  return drawn;
}

/**
 * Endless Mode: the cell of the unlock size or the run's larger Energy
 * Cell (spec 20.3), full.
 */
export function restoreStoredEnergy(world: World): void {
  const rules = energyRules(world);
  const a = world.run.arsenal;
  const stored = Math.min(rules.maxCapacity, capacityOf(world, 'energyCell'));
  a.energyCapacity = Math.max(a.energyCapacity, rules.unlockCapacity, stored);
  a.energy = a.energyCapacity;
  changed(world);
}

/** The reactor: `reactorRegen` energy per second (more with Capacitor) while the cell has room. */
export function runReactor(world: World, dt: number): void {
  const a = world.run.arsenal;
  if (a.energyCapacity <= 0 || isEnergyFull(world)) return;
  const regen = energyRules(world).reactorRegen * (1 + perkBonus(world, 'capacitor'));
  a.energy = Math.min(a.energyCapacity, a.energy + regen * dt);
}
