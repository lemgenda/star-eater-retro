/**
 * What the bots of the sandbox do to the ship and what an Ion Pulse does to
 * them. Shield and hull follow the damage rule of the game
 * (`js/modules/combat/health-pool.ts`), without the parts of a Survival run.
 */
import { resolveDamage, type DamageGuard } from '../js/modules/combat/health-pool.ts';

/** The ship of the sandbox, as far as a hit needs it. */
export interface SandboxTarget {
  hp: number;
  maxHp: number;
  shieldHp: number;
  maxShieldHp: number;
  shieldOn: boolean;
}

const guard = (shieldActive: boolean, scale: number): DamageGuard => ({ shieldActive, absorption: 0, repair: 0, armour: 0, scale });

/** One hit, or `seconds` of a beam that deals `amount` in that time; true when the hull took damage. */
export function damageShip(ship: SandboxTarget, amount: number, seconds = 1): boolean {
  const pool = { shield: ship.shieldHp, shieldMax: ship.maxShieldHp, shieldRegen: 0, hull: ship.hp, hullMax: ship.maxHp, contactGrace: 0 };
  const { hullLost } = resolveDamage(pool, amount, guard(ship.shieldOn, seconds));
  ship.shieldHp = pool.shield;
  ship.hp = pool.hull;
  return hullLost > 0;
}

/** What is left of `now` when its maximum changes: the same share, and all of it when there was no maximum. */
export function rescaled(now: number, max: number, nextMax: number): number {
  return max > 0 ? Math.min(nextMax, Math.max(0, (now / max) * nextMax)) : nextMax;
}

export interface PulseBot {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

/**
 * The bots a pulse reaches for the first time. `hits` keeps the bots
 * themselves: their places in the list change when one of them is destroyed.
 */
export function newlyReached<Bot extends PulseBot>(pulse: { readonly x: number; readonly y: number; readonly r: number; readonly hits: Set<Bot> }, bots: readonly Bot[]): Bot[] {
  const reached = bots.filter((bot) => !pulse.hits.has(bot) && Math.hypot(bot.x - pulse.x, bot.y - pulse.y) <= pulse.r + bot.r);
  for (const bot of reached) pulse.hits.add(bot);
  return reached;
}
