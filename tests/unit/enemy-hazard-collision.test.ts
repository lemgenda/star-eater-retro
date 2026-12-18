import { describe, expect, it } from 'vitest';
import { collisionSystem } from '../../js/modules/combat/collision-system.ts';
import { projectileSystem } from '../../js/modules/combat/projectile-system.ts';
import { spawnHazard } from '../../js/modules/combat/spawn.ts';
import { newWorld } from '../helpers/world.ts';

describe('moving environmental hazard collision', () => {
  it('catches a moving band that crosses a stationary ship between ticks', () => {
    const world = newWorld({ mode: 'endless' });
    world.flow.phase = 'active';
    world.player.pos = { x: 640, y: 360 };
    world.player.prev = { ...world.player.pos };
    world.player.invulnerable = 0;
    const health = world.player.health;
    if (health === null) throw new Error('Endless world has no health pool');
    health.contactGrace = 0;
    const hullBefore = health.hull;

    const hazard = spawnHazard(world, {
      kind: 'sweep',
      owner: 0,
      shape: { type: 'band', y: 320, h: 8, gapX: 0, gapW: 0 },
      telegraph: 0,
      active: 1,
      speed: 800,
    });

    projectileSystem.update(world, 0.1);
    expect(hazard.prevShape).toEqual({ type: 'band', y: 320, h: 8, gapX: 0, gapW: 0 });
    expect(hazard.shape).toEqual({ type: 'band', y: 400, h: 8, gapX: 0, gapW: 0 });
    collisionSystem.update(world, 0.1);

    expect(health.hull).toBeLessThan(hullBefore);
  });

  it('does not collide with a hazard that only crosses during its telegraph interval', () => {
    const world = newWorld({ mode: 'endless' });
    world.flow.phase = 'active';
    world.player.pos = { x: 640, y: 360 };
    world.player.prev = { ...world.player.pos };
    world.player.invulnerable = 0;
    const health = world.player.health;
    if (health === null) throw new Error('Endless world has no health pool');
    health.contactGrace = 0;
    const hullBefore = health.hull;

    const hazard = spawnHazard(world, {
      kind: 'sweep',
      owner: 0,
      shape: { type: 'band', y: 320, h: 8, gapX: 0, gapW: 0 },
      telegraph: 0.2,
      active: 1,
      speed: 800,
    });
    hazard.age = 0.1;
    hazard.prevAge = 0.1;

    projectileSystem.update(world, 0.1);
    collisionSystem.update(world, 0.1);

    expect(hazard.age).toBeCloseTo(0.2);
    expect(health.hull).toBe(hullBefore);
  });
});
