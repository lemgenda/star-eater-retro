/**
 * Ship components that grow with use and work in Endless (spec 20.3): the
 * Shield Integrity Capacitor (shield HP, from seconds of active shield),
 * the Shield Regulator (shield HP per second, from shield HP regenerated)
 * and the Rear Jets (speed, from seconds of thrust). They share the weapon
 * tracks' curve and ranks (spec 20.5).
 */
import type { MasteryTrack } from '../config/arsenal-schema.ts';
import { withLent } from '../mastery/lent-mastery.ts';
import { masteryValue } from '../mastery/mastery-curve.ts';
import { recordUse } from '../mastery/mastery-tracker.ts';
import type { HealthPool, World } from '../world/types.ts';
import type { MasteryCounter } from '../../../shared/progress-contract.ts';
import { inPlay } from '../world/in-play.ts';

const value = (world: World, track: MasteryTrack, counter: MasteryCounter): number =>
  masteryValue(track, withLent(world, track, world.run.mastery.counters[counter]), world.config.arsenal.masteryExponent);

/** Shield HP the Capacitor gives. */
export const capacitorValue = (world: World): number => value(world, world.config.arsenal.shieldCapacitor.stats.capacity, 'shieldSeconds');

/** Shield HP per second the Regulator gives. */
const regulatorValue = (world: World): number => value(world, world.config.arsenal.shieldRegulator.stats.regen, 'shieldRegenerated');

/** Speed multiplier of the Rear Jets: 1 outside Endless (P-07), and limited for the Santa ship, which nobody grows into. */
export function jetsMultiplier(world: World): number {
  if (world.run.mode !== 'endless') return 1;
  const { stats, santaMax } = world.config.arsenal.rearJets;
  const speed = value(world, stats.speed, 'thrustSeconds');
  return world.run.santa === null ? speed : Math.min(speed, santaMax);
}

/**
 * Fit the Capacitor and Regulator to the pool: its maximum and its rate
 * grow to their values, capped by the pool's limits, and never shrink.
 * New capacity is not filled (spec 20.3).
 */
export function fitShieldMastery(world: World, pool: HealthPool): void {
  const rules = world.config.endless.shield;
  pool.shieldMax = Math.max(pool.shieldMax, Math.min(rules.max, capacitorValue(world)));
  pool.shieldRegen = Math.max(pool.shieldRegen, Math.min(rules.maxRegen, regulatorValue(world)));
}

/** Count a tick of active shield and the shield HP regenerated in it. */
export function countShieldUse(world: World, dt: number, regenerated: number): void {
  if (world.powers.shield.status === 'active') recordUse(world, 'shieldSeconds', dt);
  recordUse(world, 'shieldRegenerated', regenerated);
}

/** Count a tick of thrust toward the Rear Jets. The campaign counts too (owner, 2026-12-28), though its ship flies at base speed. */
export function countThrust(world: World, dt: number): void {
  if (inPlay(world) && world.player.thrust > 0) recordUse(world, 'thrustSeconds', dt);
}
