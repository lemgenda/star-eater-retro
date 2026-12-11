/**
 * Current StarBlaster stats. The campaign always uses each track's start
 * value (design Section 3.4, leaderboard fairness); Endless Mode follows the
 * mastery curve of the `blasterShots` counter (Section 6).
 */
import type { MasteryTrack } from '../config/arsenal-schema.ts';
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
    grown ? masteryValue(track, uses, world.config.arsenal.masteryExponent) : track.start;
  return {
    range: value(s.range),
    fireInterval: value(s.fireInterval),
    bulletSpeed: value(s.bulletSpeed),
    damage: Math.round(value(s.damage)),
  };
}
