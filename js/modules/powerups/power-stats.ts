/**
 * Current Ion Pulse and Star Power values (design Section 4.3). The
 * campaign keeps its fixed rules (leaderboard fairness); Endless Mode
 * follows the mastery curves of the `ionPulses` and `starPowerSeconds`
 * counters, never below the campaign value it replaces.
 */
import type { MasteryTrack } from '../config/arsenal-schema.ts';
import type { GameRules } from '../config/schemas.ts';
import { masteryValue } from '../mastery/mastery-curve.ts';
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
}

export function ionPulseStats(world: World): IonPulseStats {
  const campaign = ionStats(world);
  if (world.run.mode !== 'endless') return campaign;
  const s = world.config.arsenal.ionPulse.stats;
  const uses = world.run.mastery.counters.ionPulses;
  return {
    radius: Math.max(campaign.radius, grown(world, s.radius, uses)),
    damage: Math.max(campaign.damage, Math.round(grown(world, s.damage, uses))),
    cooldown: campaign.cooldown,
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
