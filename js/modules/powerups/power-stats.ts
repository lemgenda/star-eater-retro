/**
 * Current Ion Pulse and Star Power values (design Section 4.3, spec 20.5).
 * The campaign keeps its fixed rules (leaderboard fairness); Endless Mode
 * follows the mastery curves of the `ionPulses` and `starPowerSeconds`
 * counters: the Ion Pulse's four tracks (Pulse Generator, Frequency
 * Modulator, Ionizer, Coolant Plasma) and their rank 10 milestones.
 */
import type { MasteryTrack } from '../config/arsenal-schema.ts';
import type { GameRules } from '../config/schemas.ts';
import { withLent } from '../mastery/lent-mastery.ts';
import { masteryValue } from '../mastery/mastery-curve.ts';
import { hasMilestone } from '../mastery/mastery-tracker.ts';
import type { World } from '../world/types.ts';

type IonRules = GameRules['powerups']['ionPulse']['base'];

/** The campaign Ion Pulse: base, or extended after the Biohazard Titan. */
export const ionStats = (world: World): IonRules => {
  const s = world.config.rules.powerups.ionPulse;
  return world.run.unlocks.has('extendedPower') ? s.extended : s.base;
};

const grown = (world: World, track: MasteryTrack, uses: number): number =>
  masteryValue(track, withLent(world, track, uses), world.config.arsenal.masteryExponent);

export interface IonPulseStats {
  readonly radius: number;
  readonly damage: number;
  readonly cooldown: number;
  /** Seconds for the ring to reach its radius. */
  readonly expandTime: number;
  /** Pixels a regular enemy is pushed outward. */
  readonly push: number;
  /** Whether a secondary pulse follows each player pulse. */
  readonly secondary: boolean;
}

export function ionPulseStats(world: World): IonPulseStats {
  const campaign = ionStats(world);
  const rules = world.config.rules.powerups.ionPulse;
  if (world.run.mode !== 'endless') return { ...campaign, expandTime: rules.expandTime, push: 0, secondary: false };
  const ion = world.config.arsenal.ionPulse;
  const s = ion.stats;
  const uses = world.run.mastery.counters.ionPulses;
  const reach = hasMilestone(world, 'ionPulses', 'pulseReach') ? ion.reachBonus : 0;
  const secondary = hasMilestone(world, 'ionPulses', 'secondaryPulse');
  return {
    radius: grown(world, s.radius, uses) + reach,
    damage: Math.round(grown(world, s.damage, uses)),
    cooldown: grown(world, s.cooldown, uses) * (secondary ? ion.secondary.cooldownFactor : 1),
    expandTime: grown(world, s.expandTime, uses),
    push: grown(world, s.push, uses),
    secondary,
  };
}

export interface StarPowerStats {
  /** Damage per second to everything inside the aura (Endless Mode only). */
  readonly damagePerSecond: number;
  /** Aura radius around the ship (Endless Mode only). */
  readonly auraRadius: number;
}

export function starPowerStats(world: World): StarPowerStats {
  const s = world.config.arsenal.starPower.stats;
  const uses = world.run.mastery.counters.starPowerSeconds;
  return { damagePerSecond: grown(world, s.damagePerSecond, uses), auraRadius: grown(world, s.auraRadius, uses) };
}

/** Whether Star Power burns by damage per second (Endless) rather than killing on contact (campaign). */
export const starPowerBurns = (world: World): boolean => world.run.mode === 'endless';
