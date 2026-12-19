import { describe, expect, it } from 'vitest';
import { spawnProjectile } from '../../js/modules/combat/spawn.ts';
import { projectileSystem } from '../../js/modules/combat/projectile-system.ts';
import { newWorld } from '../helpers/world.ts';

describe('big meteor split lifecycle', () => {
  it('splits once at the configured age into evenly spread boss-owned meteors', () => {
    const world = newWorld();
    const origin = { x: 420, y: 240 };
    const parent = spawnProjectile(world, {
      kind: 'bigMeteor',
      pos: origin,
      angle: 0,
      speed: 100,
      fromBoss: true,
      split: { after: 0.2, count: 3, speed: 180 },
    });

    if (parent === null) throw new Error('big meteor spawn was rejected');

    projectileSystem.update(world, 0.2);

    expect(parent.dead).toBe(true);
    expect(parent.pos.x).toBeCloseTo(440);
    const children = world.projectiles.filter((projectile) => projectile.id !== parent.id);
    expect(children).toHaveLength(3);
    expect(children.map((child) => child.kind)).toEqual(['meteor', 'meteor', 'meteor']);
    expect(children.every((child) => child.fromBoss)).toBe(true);
    expect(children.every((child) => child.pos.x === parent.pos.x && child.pos.y === parent.pos.y)).toBe(true);
    expect(children.every((child) => child.age === 0)).toBe(true);
    const childAngles = children.map((child) => Math.atan2(child.vel.y, child.vel.x));
    expect(childAngles[0]).toBeCloseTo((-2 * Math.PI) / 3);
    expect(childAngles[1]).toBeCloseTo(0);
    expect(childAngles[2]).toBeCloseTo((2 * Math.PI) / 3);
    for (const child of children) expect(Math.hypot(child.vel.x, child.vel.y)).toBeCloseTo(180);

    projectileSystem.update(world, 0.02);

    expect(world.projectiles).toHaveLength(4);
    expect(children.every((child) => child.age > 0)).toBe(true);
  });

  it('does not split before the configured age threshold', () => {
    const world = newWorld();
    const parent = spawnProjectile(world, {
      kind: 'bigMeteor',
      pos: { x: 420, y: 240 },
      angle: 0,
      speed: 100,
      fromBoss: true,
      split: { after: 0.2, count: 3, speed: 180 },
    });

    if (parent === null) throw new Error('big meteor spawn was rejected');

    projectileSystem.update(world, 0.19);

    expect(parent.dead).toBe(false);
    expect(world.projectiles).toHaveLength(1);
  });
});


describe('missile guidance lifecycle', () => {
  it('turns toward the current player position at its configured rate while preserving speed', () => {
    const world = newWorld();
    const missile = spawnProjectile(world, {
      kind: 'missile',
      pos: { x: 100, y: 100 },
      angle: 0,
      speed: 200,
      turnRate: Math.PI / 2,
      fromBoss: true,
    });
    if (missile === null) throw new Error('missile spawn was rejected');

    world.player.pos = { x: 100, y: 300 };
    projectileSystem.update(world, 0.5);

    expect(Math.atan2(missile.vel.y, missile.vel.x)).toBeCloseTo(Math.PI / 4);
    expect(Math.hypot(missile.vel.x, missile.vel.y)).toBeCloseTo(200);
    expect(missile.pos.x).toBeCloseTo(100 + Math.SQRT1_2 * 100);
    expect(missile.pos.y).toBeCloseTo(100 + Math.SQRT1_2 * 100);
    expect(missile.age).toBeCloseTo(0.5);
    expect(missile.life).toBeCloseTo(7.5);

    world.player.pos = { x: missile.pos.x, y: missile.pos.y + 100 };
    projectileSystem.update(world, 0.5);

    expect(Math.atan2(missile.vel.y, missile.vel.x)).toBeCloseTo(Math.PI / 2);
    expect(Math.hypot(missile.vel.x, missile.vel.y)).toBeCloseTo(200);
  });

  it('uses the 90-degree-per-second fallback when no turn rate is configured', () => {
    const world = newWorld();
    const missile = spawnProjectile(world, {
      kind: 'missile',
      pos: { x: 100, y: 100 },
      angle: 0,
      speed: 120,
      fromBoss: false,
    });
    if (missile === null) throw new Error('missile spawn was rejected');

    world.player.pos = { x: 100, y: 200 };
    projectileSystem.update(world, 0.5);

    expect(Math.atan2(missile.vel.y, missile.vel.x)).toBeCloseTo(Math.PI / 4);
    expect(Math.hypot(missile.vel.x, missile.vel.y)).toBeCloseTo(120);
  });

  it('takes the shortest turn across the negative/positive pi boundary', () => {
    const world = newWorld();
    const startAngle = (170 * Math.PI) / 180;
    const missile = spawnProjectile(world, {
      kind: 'missile',
      pos: { x: 200, y: 200 },
      angle: startAngle,
      speed: 100,
      turnRate: Math.PI / 3,
      fromBoss: true,
    });
    if (missile === null) throw new Error('missile spawn was rejected');

    world.player.pos = {
      x: 200 + Math.cos((-170 * Math.PI) / 180) * 100,
      y: 200 + Math.sin((-170 * Math.PI) / 180) * 100,
    };
    projectileSystem.update(world, 0.1);

    expect(Math.atan2(missile.vel.y, missile.vel.x)).toBeCloseTo((176 * Math.PI) / 180);
    expect(Math.hypot(missile.vel.x, missile.vel.y)).toBeCloseTo(100);
  });
});


describe('Freeze projectile lifecycle', () => {
  it.each(['burst', 'meteor', 'bigMeteor', 'skull', 'missile'] as const)(
    'pauses %s position, age, lifetime, and guidance while Freeze is active',
    (kind) => {
      const world = newWorld();
      const projectile = spawnProjectile(world, {
        kind,
        pos: { x: 200, y: 200 },
        angle: 0,
        speed: 200,
        turnRate: Math.PI,
        fromBoss: true,
        ...(kind === 'bigMeteor' ? { split: { after: 0.1, count: 3, speed: 180 } } : {}),
      });
      if (projectile === null) throw new Error(`${kind} spawn was rejected`);

      const startPos = { ...projectile.pos };
      const startVelocity = { ...projectile.vel };
      const startLife = projectile.life;
      world.player.pos = { x: 200, y: 400 };
      world.freeze = 0.5;

      projectileSystem.update(world, 0.25);

      expect(projectile.pos).toEqual(startPos);
      expect(projectile.prev).toEqual(startPos);
      expect(projectile.vel).toEqual(startVelocity);
      expect(projectile.age).toBe(0);
      expect(projectile.life).toBe(startLife);
      expect(projectile.dead).toBe(false);
      expect(world.projectiles).toHaveLength(1);

      world.freeze = 0;
      projectileSystem.update(world, 0.25);

      if (kind === 'bigMeteor') {
        expect(projectile.dead).toBe(true);
        expect(world.projectiles).toHaveLength(4);
        expect(world.projectiles.slice(1).every((child) => child.age === 0)).toBe(true);
      } else {
        expect(projectile.age).toBeCloseTo(0.25);
        expect(projectile.life).toBeCloseTo(startLife - 0.25);
        expect(projectile.pos).not.toEqual(startPos);
        if (kind === 'missile') {
          expect(Math.atan2(projectile.vel.y, projectile.vel.x)).toBeCloseTo(Math.PI / 4);
        }
      }
    },
  );
});
