/**
 * Current StarBlaster stats. The campaign always uses each track's start
 * value (decision 4, leaderboard fairness); mastery growth for Endless Mode
 * arrives with the mastery engine (design phase 3).
 */
import type { World } from '../world/types.ts';

export interface BlasterStats {
  readonly range: number;
  readonly fireInterval: number;
  readonly bulletSpeed: number;
  readonly damage: number;
}

export function blasterStats(world: World): BlasterStats {
  const s = world.config.arsenal.starBlaster.stats;
  return {
    range: s.range.start,
    fireInterval: s.fireInterval.start,
    bulletSpeed: s.bulletSpeed.start,
    damage: Math.round(s.damage.start),
  };
}
