/** How loud each going-on sound of the ship is right now, 0 to 1. */
import type { World } from '../world/types.ts';
import type { LoopLevels } from './sfx/loop-player.ts';

export const NO_LOOPS: LoopLevels = { engine: 0, brake: 0, shield: 0, beam: 0, alarm: 0 };

/** Thrust below this is only the ship holding its place. */
const QUIET = 0.02;
const audible = (level: number): number => (level < QUIET ? 0 : Math.min(1, level));

export function shipLoops(world: World, hullAlarm: number): LoopLevels {
  const { player, powers, run } = world;
  const { health } = player;
  if (player.lives <= 0 || (health !== null && health.hull <= 0)) return NO_LOOPS;
  return {
    engine: audible(player.thrust),
    brake: audible(player.braking),
    shield: powers.shield.status === 'active' ? 1 : 0,
    beam: run.arsenal.beam.status === 'firing' ? 1 : 0,
    alarm: health !== null && health.hull < health.hullMax * hullAlarm ? 1 : 0,
  };
}
