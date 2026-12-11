/** Engine loop level for the thrust sound: the ship's speed as a share of its top speed. */
import type { World } from '../world/types.ts';

export function engineLevel(world: World): number {
  const max = world.config.rules.player.maxSpeed;
  if (max <= 0 || world.player.lives <= 0) return 0;
  return Math.min(1, Math.hypot(world.player.vel.x, world.player.vel.y) / max);
}
