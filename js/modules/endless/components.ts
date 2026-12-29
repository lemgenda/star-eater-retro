/**
 * Collectable ship components (spec 20.3): six levels, raised by one per
 * eligible pickup and kept in the hangar profile. Values, steps,
 * rarity ranges and collectables come from `components` in
 * data/endless.json; nothing here holds a tuning number.
 *
 * Armour Plating and Shield Generators act in damage resolution
 * (`takeDamage` in endless-damage.ts, spec 20.4).
 */
import { COMPONENT_IDS, type ComponentId, type EndlessRules } from '../config/endless-schema.ts';
import type { CollectableKind } from '../config/schemas.ts';
import type { HangarSnapshot, World } from '../world/types.ts';

type ComponentDef = EndlessRules['components'][ComponentId];
export type ComponentLevels = Record<ComponentId, number>;

export const noComponents = (): ComponentLevels =>
  Object.fromEntries(COMPONENT_IDS.map((id) => [id, 0])) as ComponentLevels;

/** The component's value at `level`, 0 to `steps`; whole values round half up. */
export function valueAt(def: ComponentDef, level: number): number {
  const clamped = Math.min(def.steps, Math.max(0, level));
  const value = def.base + ((def.max - def.base) * clamped) / def.steps;
  return def.whole ? Math.floor(value + 0.5) : value;
}

/**
 * Rarity of the `k`-th upgrade (1-based) of a component with `steps`
 * upgrades: linear from `rarity[0]` to `rarity[1]`, decimals kept.
 */
export function upgradeRarity(def: ComponentDef, k: number): number {
  const [min, max] = def.rarity;
  if (def.steps === 1) return min;
  const step = Math.min(def.steps, Math.max(1, k));
  return min + ((step - 1) / (def.steps - 1)) * (max - min);
}

/**
 * The highest level whose value does not pass `value`. Older values (the
 * hangar, a format 1 snapshot) keep their exact size beside it, and the
 * next pickup takes the ship to the following level.
 */
export function levelFor(def: ComponentDef, value: number): number {
  let level = 0;
  while (level < def.steps && valueAt(def, level + 1) <= value) level += 1;
  return level;
}

const def = (world: World, id: ComponentId): ComponentDef => world.config.endless.components[id];

export const componentLevel = (world: World, id: ComponentId): number => world.run.components[id];

export const componentValue = (world: World, id: ComponentId): number => valueAt(def(world, id), componentLevel(world, id));

export const isMaxed = (world: World, id: ComponentId): boolean => componentLevel(world, id) >= def(world, id).steps;

/** The component a collectable raises, if any. */
export function componentOf(rules: EndlessRules, kind: CollectableKind): ComponentId | undefined {
  return COMPONENT_IDS.find((id) => rules.components[id].collectable === kind);
}

/** The rarity the component's collectable spawns with now: that of its next upgrade. */
export const nextRarity = (world: World, id: ComponentId): number => upgradeRarity(def(world, id), componentLevel(world, id) + 1);

/** Hull and capacities kept before components existed (the hangar, a format 1 snapshot). */
export interface LegacyValues {
  readonly hullMax: number;
  readonly magazineCapacity: number;
  readonly energyCapacity: number;
}

/** Levels for older values (see `levelFor`); the components they never had start at 0. */
export function componentsFromValues(rules: EndlessRules, values: LegacyValues): ComponentLevels {
  const c = rules.components;
  return {
    ...noComponents(),
    structuralIntegrity: levelFor(c.structuralIntegrity, values.hullMax),
    ammoMagazine: levelFor(c.ammoMagazine, values.magazineCapacity),
    energyCell: levelFor(c.energyCell, values.energyCapacity),
  };
}

/** Levels an Endless run starts with: those collected so far, or what older hangar values already reached. */
export function componentsFromHangar(rules: EndlessRules, hangar: HangarSnapshot): ComponentLevels {
  const older = componentsFromValues(rules, { hullMax: hangar.ship.hullMax, magazineCapacity: hangar.magazineCapacity, energyCapacity: hangar.energyCapacity });
  return Object.fromEntries(
    COMPONENT_IDS.map((id) => [id, Math.min(rules.components[id].steps, Math.max(older[id], hangar.components[id]))]),
  ) as ComponentLevels;
}

/**
 * Levels a campaign run starts with: only the magazine can rise there. The
 * level is counted for Survival; the campaign's own magazine grows by its
 * own steps.
 */
export const campaignComponents = (rules: EndlessRules, hangar: HangarSnapshot): ComponentLevels =>
  ({ ...noComponents(), ammoMagazine: componentsFromHangar(rules, hangar).ammoMagazine });

/** Ammo Storage picked up in the campaign counts for Survival (owner, 2026-12-28: both count together). */
export function countCampaignMagazine(world: World): void {
  if (!isMaxed(world, 'ammoMagazine')) world.run.components.ammoMagazine += 1;
}

/**
 * Entering Endless Mode from the campaign or a save: levels from the hangar
 * (never fewer than the run already has), then each value applied to the ship.
 */
export function fitComponents(world: World): void {
  const fromHangar = componentsFromHangar(world.config.endless, world.run.hangar);
  for (const id of COMPONENT_IDS) world.run.components[id] = Math.max(world.run.components[id], fromHangar[id]);
  const a = world.run.arsenal;
  a.alienLaser ||= world.run.hangar.alienLaser;
  a.capacity = Math.max(a.capacity, componentValue(world, 'ammoMagazine'));
  a.energyCapacity = Math.max(a.energyCapacity, componentValue(world, 'energyCell'));
  const pool = world.player.health;
  if (pool !== null) {
    const hull = componentValue(world, 'structuralIntegrity');
    if (hull > pool.hullMax) {
      pool.hull += hull - pool.hullMax;
      pool.hullMax = hull;
    }
    const { shieldMax, shieldRegen } = world.run.hangar.ship;
    const shield = Math.min(world.config.endless.shield.max, Math.max(pool.shieldMax, shieldMax));
    pool.shield += shield - pool.shieldMax;
    pool.shieldMax = shield;
    pool.shieldRegen = Math.min(world.config.endless.shield.maxRegen, Math.max(pool.shieldRegen, shieldRegen));
  }
}

/**
 * Raise a component one level and apply its value: a larger hull (the new
 * plating already fitted), a larger magazine or energy cell (capacity
 * upgrades never refill), or a level read elsewhere. Returns false at the
 * maximum, where the pickup has no effect.
 */
export function raiseComponent(world: World, id: ComponentId): boolean {
  if (isMaxed(world, id)) return false;
  const before = componentValue(world, id);
  world.run.components[id] += 1;
  const after = componentValue(world, id);
  const a = world.run.arsenal;
  const pool = world.player.health;
  switch (id) {
    case 'structuralIntegrity':
      if (pool !== null) {
        pool.hullMax = Math.max(pool.hullMax, after);
        pool.hull = Math.min(pool.hullMax, pool.hull + (after - before));
      }
      break;
    case 'ammoMagazine':
      a.capacity = Math.max(a.capacity, after);
      world.events.enqueue('ammo:changed', { bullets: a.bullets, capacity: a.capacity });
      break;
    case 'energyCell':
      a.energyCapacity = Math.max(a.energyCapacity, after);
      break;
    case 'armourPlating':
    case 'shieldGenerators':
    case 'maneuveringThrusters':
      break;
  }
  world.events.enqueue('component:raised', { id, level: world.run.components[id], value: after });
  return true;
}

/**
 * Drag of a ship that does not brake: Maneuvering Thrusters cut the drift by
 * their value (spec 20.8, P-05), in Endless only.
 */
export function coastDrag(world: World, drag: number): number {
  if (world.run.mode !== 'endless') return drag;
  return drag / (1 - componentValue(world, 'maneuveringThrusters'));
}
