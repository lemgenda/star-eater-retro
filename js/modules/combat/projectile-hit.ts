/** A projectile that ends on something: the ship, its shield or the player's fire. */
import type { ProjectileState, World } from '../world/types.ts';

/** Destroys `proj` and reports where, so its hit can be shown. Clears and sweeps remove projectiles without one. */
export function hitProjectile(world: World, proj: ProjectileState): void {
  proj.dead = true;
  world.events.enqueue('projectile:hit', {
    kind: proj.kind,
    skin: proj.skin,
    radius: proj.radius,
    pos: { ...proj.pos },
    heading: Math.atan2(proj.vel.y, proj.vel.x),
  });
}
