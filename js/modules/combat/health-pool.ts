/**
 * Shield and hull (design Section 5.1). Damage drains the shield first and
 * the overflow drains the hull. The shield regenerates after a calm delay;
 * the hull never does, only Welding Sets repair it. Pure functions over
 * the pool and the rules.
 */
import type { EndlessRules } from '../config/endless-schema.ts';
import type { HealthPool, ShipUpgrades } from '../world/types.ts';

/** A full pool; upgrades of 0 fall back to the base values. */
export function newHealthPool(rules: EndlessRules, ship: ShipUpgrades): HealthPool {
  const shieldMax = Math.min(rules.shield.max, Math.max(rules.shield.start, ship.shieldMax));
  const hullMax = Math.min(rules.hull.max, Math.max(rules.hull.start, ship.hullMax));
  return {
    shield: shieldMax,
    shieldMax,
    shieldRegen: Math.min(rules.shield.maxRegen, Math.max(rules.shield.regen, ship.shieldRegen)),
    hull: hullMax,
    hullMax,
    calm: Infinity,
    contactGrace: 0,
  };
}

/** Drain `amount`, shield first; returns the hull lost. */
export function drainPool(pool: HealthPool, amount: number): number {
  const fromShield = Math.min(pool.shield, amount);
  pool.shield -= fromShield;
  const fromHull = Math.min(pool.hull, amount - fromShield);
  pool.hull -= fromHull;
  pool.calm = 0;
  return fromHull;
}

/**
 * Advance timers and regenerate the shield once calm for `regenDelay`
 * seconds, at `rate` times its regeneration (the Plating perk).
 */
export function regenPool(pool: HealthPool, dt: number, regenDelay: number, rate = 1): void {
  pool.calm += dt;
  pool.contactGrace = Math.max(0, pool.contactGrace - dt);
  if (pool.calm >= regenDelay) pool.shield = Math.min(pool.shieldMax, pool.shield + pool.shieldRegen * rate * dt);
}

export const isDestroyed = (pool: HealthPool): boolean => pool.hull <= 0;

export function repairHull(pool: HealthPool, amount: number): void {
  pool.hull = Math.min(pool.hullMax, pool.hull + amount);
}

/** Hull Plate: a larger hull, the new plating already fitted. */
export function upgradeHull(pool: HealthPool, rules: EndlessRules): void {
  const step = Math.min(rules.hull.plateStep, rules.hull.max - pool.hullMax);
  pool.hullMax += step;
  pool.hull += step;
}

/** Shield Upgrade: more capacity and faster regeneration, each to its cap. */
export function upgradeShield(pool: HealthPool, rules: EndlessRules): void {
  const step = Math.min(rules.shield.upgradeStep, rules.shield.max - pool.shieldMax);
  pool.shieldMax += step;
  pool.shield += step;
  pool.shieldRegen = Math.min(rules.shield.maxRegen, pool.shieldRegen + rules.shield.regenStep);
}

export const canRepairHull = (pool: HealthPool): boolean => pool.hull < pool.hullMax;
export const canUpgradeHull = (pool: HealthPool, rules: EndlessRules): boolean => pool.hullMax < rules.hull.max;
export const canUpgradeShield = (pool: HealthPool, rules: EndlessRules): boolean =>
  pool.shieldMax < rules.shield.max || pool.shieldRegen < rules.shield.maxRegen;

export const shipUpgradesOf = (pool: HealthPool): ShipUpgrades => ({
  shieldMax: pool.shieldMax,
  shieldRegen: pool.shieldRegen,
  hullMax: pool.hullMax,
});
