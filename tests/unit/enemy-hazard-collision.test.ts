import { describe, expect, it } from 'vitest';
import { collisionSystem } from '../../js/modules/combat/collision-system.ts';
import { projectileSystem } from '../../js/modules/combat/projectile-system.ts';
import { spawnHazard } from '../../js/modules/combat/spawn.ts';
import { newWorld } from '../helpers/world.ts';

function endlessWorldAt(x: number, y: number) {
  const world = newWorld({ mode: 'endless' });
  world.flow.phase = 'active';
  world.player.pos = { x, y };
  world.player.prev = { x, y };
  world.player.invulnerable = 0;
  const health = world.player.health;
  if (health === null) throw new Error('Endless world has no health pool');
  health.contactGrace = 0;
  return { world, health };
}

describe('moving environmental hazard collision', () => {
  it('catches a moving band that crosses a stationary ship between ticks', () => {
    const { world, health } = endlessWorldAt(640, 360);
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

  it('catches a moving circle that crosses a stationary ship between ticks', () => {
    const { world, health } = endlessWorldAt(640, 360);
    const hullBefore = health.hull;
    const hazard = spawnHazard(world, {
      kind: 'sweep',
      owner: 0,
      shape: { type: 'circle', x: 500, y: 360, r: 12 },
      telegraph: 0,
      active: 1,
    });

    projectileSystem.update(world, 0.1);
    hazard.shape = { type: 'circle', x: 780, y: 360, r: 12 };
    collisionSystem.update(world, 0.1);

    expect(health.hull).toBeLessThan(hullBefore);
  });

  it('catches a moving rectangle that crosses a stationary ship between ticks', () => {
    const { world, health } = endlessWorldAt(640, 360);
    const hullBefore = health.hull;
    const hazard = spawnHazard(world, {
      kind: 'sweep',
      owner: 0,
      shape: { type: 'rect', x: 500, y: 350, w: 20, h: 20 },
      telegraph: 0,
      active: 1,
    });

    projectileSystem.update(world, 0.1);
    hazard.shape = { type: 'rect', x: 780, y: 350, w: 20, h: 20 };
    collisionSystem.update(world, 0.1);

    expect(health.hull).toBeLessThan(hullBefore);
  });

  it('catches a moving ship and moving circle whose paths cross between ticks', () => {
    const { world, health } = endlessWorldAt(800, 360);
    const hullBefore = health.hull;
    const hazard = spawnHazard(world, {
      kind: 'sweep',
      owner: 0,
      shape: { type: 'circle', x: 500, y: 360, r: 12 },
      telegraph: 0,
      active: 1,
    });

    projectileSystem.update(world, 0.1);
    hazard.shape = { type: 'circle', x: 900, y: 360, r: 12 };
    world.player.prev = { x: 800, y: 360 };
    world.player.pos = { x: 600, y: 360 };
    collisionSystem.update(world, 0.1);

    expect(health.hull).toBeLessThan(hullBefore);
  });

  it('resolves a sweep crossing the player on the same tick it exits the arena', () => {
    const { world, health } = endlessWorldAt(640, 710);
    const hullBefore = health.hull;
    const arenaHeight = world.config.rules.arena.height;
    const hazard = spawnHazard(world, {
      kind: 'sweep',
      owner: 0,
      shape: { type: 'band', y: arenaHeight - 50, h: 8, gapX: 0, gapW: 0 },
      telegraph: 0,
      active: 1,
      speed: 1000,
    });

    projectileSystem.update(world, 0.1);
    expect(hazard.shape).toEqual({ type: 'band', y: arenaHeight + 50, h: 8, gapX: 0, gapW: 0 });
    expect(hazard.dead).toBe(false);
    collisionSystem.update(world, 0.1);

    expect(health.hull).toBeLessThan(hullBefore);
  });

  it('applies only live-window damage and resolves the final active fraction for circle, rectangle, and band hazards', () => {
    const fixtures = [
      { kind: 'toxicCloud' as const, shape: { type: 'circle' as const, x: 640, y: 360, r: 24 } },
      { kind: 'laserLane' as const, shape: { type: 'rect' as const, x: 620, y: 340, w: 40, h: 40 } },
      { kind: 'sweep' as const, shape: { type: 'band' as const, y: 360, h: 24, gapX: 0, gapW: 0 } },
    ];

    for (const fixture of fixtures) {
      const { world, health } = endlessWorldAt(640, 360);
      const hazard = spawnHazard(world, {
        kind: fixture.kind,
        owner: 0,
        shape: fixture.shape,
        telegraph: 0.2,
        active: 0.02,
      });
      hazard.age = 0.18;
      hazard.prevAge = 0.18;
      const total = () => health.shield + health.hull;

      const beforeTelegraphEnd = total();
      projectileSystem.update(world, 0.01);
      collisionSystem.update(world, 0.01);
      expect(total()).toBe(beforeTelegraphEnd);

      const beforeFirstLiveFraction = total();
      projectileSystem.update(world, 0.02);
      collisionSystem.update(world, 0.02);
      expect(total()).toBeLessThan(beforeFirstLiveFraction);

      const beforeFinalLiveFraction = total();
      projectileSystem.update(world, 0.02);
      collisionSystem.update(world, 0.02);
      expect(hazard.dead).toBe(false);
      expect(total()).toBeLessThan(beforeFinalLiveFraction);

      const afterExpiry = total();
      projectileSystem.update(world, 0.02);
      collisionSystem.update(world, 0.02);
      expect(hazard.dead).toBe(true);
      expect(total()).toBe(afterExpiry);
    }
  });

  it('does not collide with a hazard that only crosses during its telegraph interval', () => {
    const { world, health } = endlessWorldAt(640, 360);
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
