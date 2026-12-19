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
