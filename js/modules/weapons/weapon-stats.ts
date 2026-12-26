/**
 * Current StarBlaster stats. The campaign always uses each track's start
 * value (design Section 3.4, leaderboard fairness); Endless Mode follows the
 * mastery curve of the `blasterShots` counter (Section 6).
 */
import type { MasteryTrack } from '../config/arsenal-schema.ts';
import { withLent } from '../mastery/lent-mastery.ts';
import { masteryValue } from '../mastery/mastery-curve.ts';
import type { World } from '../world/types.ts';

export interface BlasterStats {
  readonly range: number;
  readonly fireInterval: number;
  readonly bulletSpeed: number;
  readonly damage: number;
}

export function blasterStats(world: World): BlasterStats {
  const s = world.config.arsenal.starBlaster.stats;
  const grown = world.run.mode === 'endless';
  const uses = world.run.mastery.counters.blasterShots;
  const value = (track: MasteryTrack): number =>
    grown ? masteryValue(track, withLent(world, track, uses), world.config.arsenal.masteryExponent) : track.start;
  return {
    range: value(s.range),
    fireInterval: value(s.fireInterval),
    bulletSpeed: value(s.bulletSpeed),
    damage: Math.round(value(s.damage)),
  };
}

export interface BeamStats {
  readonly range: number;
  readonly width: number;
  readonly energyUse: number;
  readonly overheatChance: number;
  readonly duration: number;
  readonly cooldown: number;
  readonly damagePerSecond: number;
  /** Growth of the beam's reach per second of a sweep (P-12). */
  readonly reachSpeed: number;
}

/** Current Nose Beam stats from the `beamEnergy` counter; the beam fires only in Endless Mode. */
export function beamStats(world: World): BeamStats {
  const s = world.config.arsenal.noseBeam.stats;
  const uses = world.run.mastery.counters.beamEnergy;
  const value = (track: MasteryTrack): number => masteryValue(track, withLent(world, track, uses), world.config.arsenal.masteryExponent);
  return {
    range: value(s.range),
    width: value(s.width),
    energyUse: value(s.energyUse),
    overheatChance: value(s.overheatChance),
    duration: value(s.duration),
    cooldown: value(s.cooldown),
    damagePerSecond: value(s.damagePerSecond),
    reachSpeed: value(s.reachSpeed),
  };
}

/** Dual Laser wing beams always fire at the best value of every track (design 4.2). */
export function wingBeamStats(world: World): BeamStats {
  const s = world.config.arsenal.noseBeam.stats;
  return {
    range: s.range.best,
    width: s.width.best,
    energyUse: s.energyUse.best,
    overheatChance: s.overheatChance.best,
    duration: s.duration.best,
    cooldown: s.cooldown.best,
    damagePerSecond: s.damagePerSecond.best,
    reachSpeed: s.reachSpeed.best,
  };
}
