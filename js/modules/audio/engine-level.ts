/** Engine loop level for the thrust sound: the thruster's output this tick. */
import type { World } from '../world/types.ts';

export function engineLevel(world: World): number {
  if (world.player.lives <= 0) return 0;
  return Math.min(1, Math.max(0, world.player.thrust));
}
