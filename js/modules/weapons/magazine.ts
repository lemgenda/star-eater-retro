/**
 * The StarBlaster magazine: capacity from the Biohazard Titan and Ammo
 * Storage pickups, bullets from the StarBlaster pickup and Bullet pickups
 * (design Sections 3.1 to 3.3). Every change emits `ammo:changed`.
 */
import { capacityOf } from '../endless/components.ts';
import type { World } from '../world/types.ts';

const magazineRules = (world: World) => world.config.arsenal.starBlaster.magazine;

function changed(world: World): void {
  const a = world.run.arsenal;
  world.events.enqueue('ammo:changed', { bullets: a.bullets, capacity: a.capacity });
}

export const isMagazineFull = (world: World): boolean =>
  world.run.arsenal.bullets >= world.run.arsenal.capacity;

export const canGrowMagazine = (world: World): boolean => {
  const capacity = world.run.arsenal.capacity;
  return capacity > 0 && capacity < magazineRules(world).maxCapacity;
};

/** The Biohazard Titan's reward: an empty magazine of the unlock size. */
export function grantMagazine(world: World): void {
  const a = world.run.arsenal;
  a.capacity = Math.max(a.capacity, magazineRules(world).unlockCapacity);
  changed(world);
}

/** Ammo Storage pickup: one storage step more, up to the maximum. */
export function growMagazine(world: World): void {
  const rules = magazineRules(world);
  const a = world.run.arsenal;
  a.capacity = Math.min(rules.maxCapacity, a.capacity + rules.storageStep);
  changed(world);
}

/** Add bullets, never beyond the magazine's capacity. */
export function addBullets(world: World, amount: number): void {
  const a = world.run.arsenal;
  a.bullets = Math.min(a.capacity, a.bullets + amount);
  changed(world);
}

/**
 * Entering Endless Mode from the campaign: the magazine takes the run's
 * Ammunition Magazine size (spec 20.3) and starts full.
 */
export function restoreStoredMagazine(world: World): void {
  const a = world.run.arsenal;
  a.capacity = Math.max(a.capacity, Math.min(magazineRules(world).maxCapacity, capacityOf(world, 'ammoMagazine')));
  a.bullets = a.capacity;
  changed(world);
}

/** The StarBlaster pickup: the gun, with a full magazine (decision 3). */
export function equipBlaster(world: World): void {
  const a = world.run.arsenal;
  if (a.capacity === 0) a.capacity = magazineRules(world).unlockCapacity;
  a.blaster = true;
  a.bullets = a.capacity;
  a.unlockTimer = null;
  world.events.enqueue('weapon:unlocked', { weapon: 'starBlaster' });
  changed(world);
}
