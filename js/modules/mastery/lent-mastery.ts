/**
 * Mastery lent by Santa Adventure: the skill level of the day counts as that
 * many ranks of every track, on top of the player's own uses. The counters
 * keep real uses only, so a badge is still earned by playing.
 */
import type { MasteryTrack } from '../config/arsenal-schema.ts';
import type { World } from '../world/types.ts';

/** `uses` of a track plus what the season lends; the uses themselves in every other run. */
export function withLent(world: World, track: MasteryTrack, uses: number): number {
  const santa = world.run.santa;
  return santa === null ? uses : uses + (track.milestone * santa.skill) / world.config.arsenal.masteryRanks;
}
