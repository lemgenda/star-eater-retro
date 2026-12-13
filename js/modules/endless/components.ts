/**
 * Ship components of an Endless run (spec 20.3). Each component has a
 * level from 0 (its base value) to `levels`; one pickup of its collectable
 * raises it by one. The level is run state: it is kept in the run's
 * snapshot and starts again from 0 with a new run. A full component no
 * longer spawns, and a pickup that arrives late is refused.
 *
 * Structural Integrity sets the hull's size, the Ammunition Magazine and
 * the Energy Cell the weapon capacities, and Maneuvering Thrusters the
 * drift damping. Armour Plating, the Shield Generators and the Alien Laser
 * are kept here for damage resolution and weapon unlocks.
 */
import { COMPONENT_IDS, type ComponentId, type EndlessRules } from '../config/endless-schema.ts';
import type { CollectableKind } from '../config/schemas.ts';
import { upgradeRarity } from '../config/spawn-tables.ts';
import type { ComponentLevels, HangarSnapshot, World } from '../world/types.ts';

type Components = EndlessRules['components'];

/** Every component at its base value. */
export const baseComponents = (): ComponentLevels =>
  Object.fromEntries(COMPONENT_IDS.map((id) => [id, 0])) as ComponentLevels;

/** The value of component `id` at `level`. */
export function componentValue(parts: Components, id: ComponentId, level: number): number {
  const part = parts[id];
  return part.base + part.step * Math.min(Math.max(level, 0), part.levels);
}

/** The lowest level whose value reaches `value` (never below 0 or above the top). */
export function levelReaching(parts: Components, id: ComponentId, value: number): number {
  const part = parts[id];
  if (value <= part.base) return 0;
  return Math.min(part.levels, Math.ceil((value - part.base) / part.step - 1e-9));
}

/**
 * Levels for a run that starts from a hangar: the hull, magazine and cell
 * the hangar already reached carry over, rounded up to whole levels, so
 * nothing earned before components existed is lost (spec 20.2).
 */
export function componentsFromHangar(parts: Components, hangar: HangarSnapshot): ComponentLevels {
  return {
    ...baseComponents(),
    structuralIntegrity: levelReaching(parts, 'structuralIntegrity', hangar.ship.hullMax),
    ammoMagazine: levelReaching(parts, 'ammoMagazine', hangar.magazineCapacity),
    energyCell: levelReaching(parts, 'energyCell', hangar.energyCapacity),
  };
}

/** The component whose collectable `kind` is, if any. */
function componentOfKind(parts: Components, kind: CollectableKind): ComponentId | undefined {
  return COMPONENT_IDS.find((id) => parts[id].collectable === kind);
}

/** The current value of a component in this run. */
export const valueOf = (world: World, id: ComponentId): number =>
  componentValue(world.config.endless.components, id, world.run.components[id]);

/** A whole-number capacity (magazine, cell, hull). */
export const capacityOf = (world: World, id: ComponentId): number => Math.round(valueOf(world, id));

/** Whether a component may still rise: below its top and with its requirement met. */
export function canRaise(world: World, id: ComponentId): boolean {
  const part = world.config.endless.components[id];
  const levels = world.run.components;
  if (levels[id] >= part.levels) return false;
  return part.requires === undefined || levels[part.requires.component] >= part.requires.level;
}

/** Rarity of the next upgrade of a component (spec 20.3). */
export function nextRarity(world: World, id: ComponentId): number {
  const part = world.config.endless.components[id];
  return upgradeRarity(part.rarity, world.run.components[id] + 1, part.levels);
}

/** Endless only: the component a pickup of `kind` raises. */
export function endlessComponent(world: World, kind: CollectableKind): ComponentId | undefined {
  return world.run.mode === 'endless' ? componentOfKind(world.config.endless.components, kind) : undefined;
}

/** Whether a pickup of `kind` would be refused now: an Endless component that cannot rise. */
export function isRefused(world: World, kind: CollectableKind): boolean {
  const id = endlessComponent(world, kind);
  return id !== undefined && !canRaise(world, id);
}

/**
 * Fit the hull and capacities to the run's components. Capacity upgrades
 * do not refill (spec 20.3): the hull, bullets and energy keep their
 * amounts, within the new sizes.
 */
export function applyComponents(world: World): void {
  const pool = world.player.health;
  if (pool !== null) {
    pool.hullMax = capacityOf(world, 'structuralIntegrity');
    pool.hull = Math.min(pool.hull, pool.hullMax);
  }
  const a = world.run.arsenal;
  if (a.capacity > 0) {
    a.capacity = capacityOf(world, 'ammoMagazine');
    a.bullets = Math.min(a.bullets, a.capacity);
    world.events.enqueue('ammo:changed', { bullets: a.bullets, capacity: a.capacity });
  }
  if (a.energyCapacity > 0) {
    a.energyCapacity = capacityOf(world, 'energyCell');
    a.energy = Math.min(a.energy, a.energyCapacity);
    world.events.enqueue('energy:changed', { energy: a.energy, capacity: a.energyCapacity });
  }
}

/** Raise a component by one level; false when it cannot rise. */
export function raiseComponent(world: World, id: ComponentId): boolean {
  if (!canRaise(world, id)) return false;
  const level = world.run.components[id] + 1;
  world.run.components[id] = level;
  applyComponents(world);
  world.events.enqueue('component:raised', { id, level, levels: world.config.endless.components[id].levels });
  return true;
}
