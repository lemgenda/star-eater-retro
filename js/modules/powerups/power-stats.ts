/**
 * Current Ion Pulse and Star Power values (design Section 4.3). The
 * campaign keeps its fixed rules (leaderboard fairness); Endless Mode
 * follows the mastery curves of the `ionPulses` and `starPowerSeconds`
 * counters, never below the campaign value it replaces.
 */
import type { MasteryTrack } from '../config/arsenal-schema.ts';
import type { GameRules } from '../config/schemas.ts';
import { masteryRank, masteryValue } from '../mastery/mastery-curve.ts';
import type { World } from '../world/types.ts';

type IonRules = GameRules['powerups']['ionPulse']['base'];

/** The campaign Ion Pulse: base, or extended after the Biohazard Titan. */
export const ionStats = (world: World): IonRules => {
  const s = world.config.rules.powerups.ionPulse;
  return world.run.unlocks.has('extendedPower') ? s.extended : s.base;
};

const grown = (world: World, track: MasteryTrack, uses: number): number =>
  masteryValue(track, uses, world.config.arsenal.masteryExponent);

export interface IonPulseStats {
  readonly radius: number;
  readonly damage: number;
  readonly cooldown: number;
  /** Seconds the ring takes to reach its radius. */
  readonly expandTime: number;
  /** Pixels an enemy the ring reaches is pushed outward. */
  readonly push: number;
  /** Whether a half-strength secondary ring follows (Ionizer top rank). */
  readonly secondary: boolean;
}

/**
 * Endless: the four Ion Pulse tracks of spec 20.6 (radius, expansion
 * speed, damage and push, cooldown) on the `ionPulses` counter, never
 * weaker than the campaign pulse they replace. The Frequency Modulator's
 * top rank widens the ring; the Ionizer's adds the secondary ring and
 * lengthens the cooldown.
 */
export function ionPulseStats(world: World): IonPulseStats {
  const campaign = ionStats(world);
  const expandTime = world.config.rules.powerups.ionPulse.expandTime;
  if (world.run.mode !== 'endless') return { ...campaign, expandTime, push: 0, secondary: false };
  const ion = world.config.arsenal.ionPulse;
  const s = ion.stats;
  const uses = world.run.mastery.counters.ionPulses;
  const wide = masteryRank(s[ion.wideRing.track], uses) >= ion.wideRing.rank ? ion.wideRing.radius : 0;
  const secondary = masteryRank(s[ion.secondary.track], uses) >= ion.secondary.rank;
  const radius = Math.max(campaign.radius, grown(world, s.radius, uses)) + wide;
  const cooldown = Math.min(campaign.cooldown, grown(world, s.cooldown, uses));
  return {
    radius,
    damage: Math.max(campaign.damage, Math.round(grown(world, s.damage, uses))),
    cooldown: secondary ? cooldown * (1 + ion.secondary.cooldownAdd) : cooldown,
    expandTime: radius / grown(world, s.expansionSpeed, uses),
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
