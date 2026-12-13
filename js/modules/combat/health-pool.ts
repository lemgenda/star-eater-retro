/**
 * Shield and hull (design Section 5.1, spec 20.4 and 20.5). The shield
 * holds HP that absorbs only while the Shield power-up is active and
 * regenerates while it is off; `resolveHit` is the one rule for a hit.
 * The hull never regenerates: Welding Sets and the Shield Generators
 * repair it. The hull's size is the Structural Integrity component
 * (endless/components.ts). Pure functions over the pool and the rules.
 */
import type { HealthPool, ShipUpgrades } from '../world/types.ts';

/** A full pool: a shield of `shield.max` HP regaining `shield.regen` per second, and a hull of `hullMax`. */
export function newHealthPool(shield: { readonly max: number; readonly regen: number }, hullMax: number): HealthPool {
  return { shield: shield.max, shieldMax: shield.max, shieldRegen: shield.regen, hull: hullMax, hullMax, contactGrace: 0 };
}

/** What absorbs a hit (spec 20.5); amounts are per hit, or per `scale` seconds for continuous damage. */
export interface Absorption {
  /** The Shield power-up is active: the shield may absorb. */
  readonly active: boolean;
  /** Shield Generator absorption (DA). */
  readonly absorb: number;
  /** Hull repaired by a hit the shield takes whole (the Shield Generator level L). */
  readonly repair: number;
  /** Armour Plating: the share of hull damage it stops, 0 to 1. */
  readonly armour: number;
  /** The least a hit on the hull costs (D-05). */
  readonly minHull: number;
}

export interface HitResult {
  readonly shieldLost: number;
  readonly hullLost: number;
  readonly repaired: number;
}

/**
 * Resolve one hit of `damage` (spec 20.5):
 * 1. shield off or empty: no absorption and no repair;
 * 2. damage below DA skips the shield and goes to the hull;
 * 3. otherwise DA is absorbed and the rest is taken from the shield;
 * 4 and 6. a rest the shield takes whole (or a rest of zero) repairs
 *    the hull by L, up to its maximum;
 * 5. an overflow reaches the hull, with no repair;
 * 7. Armour Plating reduces hull damage once, after the shield, and a hit
 *    on the hull costs at least `minHull`.
 */
export function resolveHit(pool: HealthPool, damage: number, a: Absorption): HitResult {
  let toHull = damage;
  let shieldLost = 0;
  let repaired = 0;
  if (a.active && pool.shield > 0 && damage >= a.absorb) {
    const rest = damage - a.absorb;
    shieldLost = Math.min(pool.shield, rest);
    pool.shield -= shieldLost;
    toHull = rest - shieldLost;
    if (toHull <= 0) {
      repaired = Math.min(a.repair, pool.hullMax - pool.hull);
      pool.hull += repaired;
    }
  }
  let hullLost = 0;
  if (toHull > 0) {
    hullLost = Math.min(pool.hull, Math.max(a.minHull, toHull * (1 - a.armour)));
    pool.hull -= hullLost;
  }
  return { shieldLost, hullLost, repaired };
}

/**
 * Advance timers; while `charging` (the Shield power-up is off) the shield
 * regenerates at `rate` times its regeneration (the Plating perk).
 * Returns the shield HP regained.
 */
export function regenPool(pool: HealthPool, dt: number, charging: boolean, rate = 1): number {
  pool.contactGrace = Math.max(0, pool.contactGrace - dt);
  if (!charging) return 0;
  const before = pool.shield;
  pool.shield = Math.min(pool.shieldMax, pool.shield + pool.shieldRegen * rate * dt);
  return pool.shield - before;
}

export const isDestroyed = (pool: HealthPool): boolean => pool.hull <= 0;

export function repairHull(pool: HealthPool, amount: number): void {
  pool.hull = Math.min(pool.hullMax, pool.hull + amount);
}

/** Star Energy: recharge the shield by `amount`, up to its capacity. */
export function rechargeShield(pool: HealthPool, amount: number): void {
  pool.shield = Math.min(pool.shieldMax, pool.shield + amount);
}

export const canRepairHull = (pool: HealthPool): boolean => pool.hull < pool.hullMax;
export const canRechargeShield = (pool: HealthPool): boolean => pool.shield < pool.shieldMax;

export const shipUpgradesOf = (pool: HealthPool): ShipUpgrades => ({
  shieldMax: pool.shieldMax,
  shieldRegen: pool.shieldRegen,
  hullMax: pool.hullMax,
});
