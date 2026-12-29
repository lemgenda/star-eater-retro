/**
 * Shield and hull (design Section 5.1, spec 20.4). Every Endless hit goes
 * through `resolveDamage`. The shield absorbs only while the Shield
 * power-up is active and regenerates only during its cooldown (owner,
 * O-01); the hull never regenerates, only Welding Sets and the Shield
 * Generator repair mend it. Pure functions over the pool and the rules.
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
    contactGrace: 0,
  };
}

/** What stands between a hit and the hull (spec 20.4). */
export interface DamageGuard {
  /** Whether the Shield power-up is active. */
  readonly shieldActive: boolean;
  /** Shield Generator absorption `DA`. */
  readonly absorption: number;
  /** Shield Generator level `L`: hull repaired when the shield takes a hit whole. */
  readonly repair: number;
  /** Armour Plating reduction, applied once to hull damage. */
  readonly armour: number;
  /**
   * 1 for a hit; the tick's `dt` for damage dealt per second (beams,
   * hazards), so absorption, repair, armour and the 1-point minimum apply
   * per second of exposure rather than per tick.
   */
  readonly scale: number;
}

export interface DamageOutcome {
  readonly shieldLost: number;
  readonly hullLost: number;
  readonly repaired: number;
}

const NOTHING: DamageOutcome = { shieldLost: 0, hullLost: 0, repaired: 0 };

/**
 * Resolve one hit of `amount` (spec 20.4), rule by rule:
 * 1. shield inactive or depleted: no absorption, no repair, all to the hull;
 * 2. `D < DA`: the hit bypasses absorption and goes to the hull;
 * 3. `D >= DA`: `DA` is absorbed and the rest goes to the shield;
 * 4. the shield takes the rest whole: the hull is repaired by `L`;
 * 5. the rest overflows the shield: the overflow reaches the hull, no repair;
 * 6. the rest is zero: the active, operational shield still repairs;
 * 7. Armour Plating reduces hull damage once, and a hit costs at least 1.
 */
export function resolveDamage(pool: HealthPool, amount: number, guard: DamageGuard): DamageOutcome {
  if (amount <= 0) return NOTHING;
  const absorption = guard.absorption * guard.scale;
  let toHull = amount;
  let shieldLost = 0;
  let repaired = 0;
  if (guard.shieldActive && pool.shield > 0 && amount >= absorption) {
    const rest = amount - absorption;
    if (rest <= pool.shield) {
      shieldLost = rest;
      toHull = 0;
      repaired = Math.min(guard.repair * guard.scale, pool.hullMax - pool.hull);
    } else {
      shieldLost = pool.shield;
      toHull = rest - pool.shield;
    }
  }
  pool.shield -= shieldLost;
  const hullLost = toHull > 0 ? Math.min(pool.hull, Math.max(guard.scale, toHull - guard.armour * guard.scale)) : 0;
  pool.hull = pool.hull - hullLost + repaired;
  return { shieldLost, hullLost, repaired };
}

/**
 * Advance timers and, while the Shield power-up recharges
 * (`recharging`), regenerate the shield at `rate` times its regeneration
 * (the Plating perk).
 */
export function regenPool(pool: HealthPool, dt: number, recharging: boolean, rate = 1): void {
  pool.contactGrace = Math.max(0, pool.contactGrace - dt);
  if (recharging) pool.shield = Math.min(pool.shieldMax, pool.shield + pool.shieldRegen * rate * dt);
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

export const shipUpgradesOf = (pool: Readonly<ShipUpgrades>): ShipUpgrades => ({
  shieldMax: pool.shieldMax,
  shieldRegen: pool.shieldRegen,
  hullMax: pool.hullMax,
});
