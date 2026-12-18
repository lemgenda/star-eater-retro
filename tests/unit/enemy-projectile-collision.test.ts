import { describe, expect, it } from 'vitest';
import { collisionSystem } from '../../js/modules/combat/collision-system.ts';
import { spawnProjectile } from '../../js/modules/combat/spawn.ts';
import { projectileSystem } from '../../js/modules/combat/projectile-system.ts';
import type { ProjectileKind } from '../../js/modules/world/types.ts';
import { newWorld } from '../helpers/world.ts';

describe('enemy projectile collision', () => {
  it.each(['burst', 'meteor', 'bigMeteor', 'skull', 'missile'] satisfies ProjectileKind[])(
    'catches a fast %s that crosses the ship between simulation ticks',
    (kind) => {
      const world = newWorld({ mode: 'endless' });
      world.flow.phase = 'active';
      world.player.invulnerable = 0;
      const health = world.player.health;
      if (health === null) throw new Error('Endless world has no health pool');
      const hullBefore = health.hull;
      const start = { x: world.player.pos.x - 100, y: world.player.pos.y };
      const projectile = spawnProjectile(world, {
        kind,
        pos: start,
        angle: 0,
        speed: 10_000,
        fromBoss: false,
      });
      if (projectile === null) throw new Error('projectile spawn was rejected');

      // Production order: projectile motion precedes collision resolution.
      projectileSystem.update(world, 0.02);
      expect(projectile.pos.x).toBeGreaterThan(world.player.pos.x);
      expect(Math.abs(projectile.pos.y - world.player.pos.y)).toBeGreaterThanOrEqual(0);

      collisionSystem.update(world, 0.02);

      expect(projectile.dead).toBe(true);
      expect(health.hull).toBeLessThan(hullBefore);
    },
  );

  it('uses relative motion when the ship crosses a stationary projectile', () => {
    const world = newWorld({ mode: 'endless' });
    world.flow.phase = 'active';
    world.player.invulnerable = 0;
    const health = world.player.health;
    if (health === null) throw new Error('Endless world has no health pool');
    const hullBefore = health.hull;
    const start = { ...world.player.pos };
    const projectile = spawnProjectile(world, {
      kind: 'meteor',
      pos: start,
      angle: 0,
      speed: 0,
      fromBoss: false,
    });
    if (projectile === null) throw new Error('projectile spawn was rejected');

    world.player.prev = { ...start };
    world.player.pos = { x: start.x + 100, y: start.y };
    projectileSystem.update(world, 0.02);
    collisionSystem.update(world, 0.02);

    expect(projectile.dead).toBe(true);
    expect(health.hull).toBeLessThan(hullBefore);
  });
});
