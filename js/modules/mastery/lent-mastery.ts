/**
 * Mastery lent by Santa Adventure or a test ship: its level counts as that many
 * ranks of every track, on top of the player's own uses. The counters keep real
 * uses only, so a badge is still earned by playing.
 */
import type { MasteryTrack } from '../config/arsenal-schema.ts';
import type { World } from '../world/types.ts';
import { usesForRank } from './mastery-curve.ts';

/** `uses` of a track plus what the run is lent; the uses themselves in every other run. */
export function withLent(world: World, track: MasteryTrack, uses: number): number {
  const level = world.run.santa?.skill ?? world.run.testShip ?? 0;
  if (level <= 0) return uses;
  return uses + usesForRank(track, level, world.config.arsenal.masteryRanks, world.config.arsenal.masteryRankExponent);
}
