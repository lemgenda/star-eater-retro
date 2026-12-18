import { describe, expect, it } from 'vitest';
import { bossDef } from '../../js/modules/config/game-config.ts';
import { collisionSystem } from '../../js/modules/combat/collision-system.ts';
import { projectileSystem } from '../../js/modules/combat/projectile-system.ts';
import { spawnBeam } from '../../js/modules/combat/spawn.ts';
import { createBoss } from '../../js/modules/bosses/boss-system.ts';
import { spawnEnemyOfType } from '../../js/modules/enemies/director.ts';
import { newWorld } from '../helpers/world.ts';

function endlessWorldAt(x: number, y: number) {
  const world = newWorld({ mode: 'endless' });
  world.flow.phase = 'active';
  world.player.invulnerable = 0;
  world.player.pos = { x, y };
  world.player.prev = { x, y };
  const health = world.player.health;
  if (health === null) throw new Error('Endless world has no health pool');
  health.contactGrace = 0;
  return { world, health };
}

describe('enemy beam collision', () => {
  it('catches a ship that crosses a live stationary beam between simulation ticks', () => {
    const { world, health } = endlessWorldAt(640, 360);
    const hullBefore = health.hull;
    const owner = spawnEnemyOfType(world, 'beamShooter.teal', false);
    owner.pos = { x: 540, y: 360 };
    const beam = spawnBeam(world, {
      kind: 'enemy', owner: owner.id, ownerIsBoss: false,
      origin: owner.pos, angle: 0, length: 200, width: 8, hitWidth: 12,
      telegraph: 0.2, active: 1,
    });
    beam.age = beam.telegraph;
    world.player.prev = { x: 640, y: 260 };
    world.player.pos = { x: 640, y: 460 };

    projectileSystem.update(world, 0.02);
    collisionSystem.update(world, 0.02);

    expect(health.hull).toBeLessThan(hullBefore);
    expect(beam.dead).toBe(false);
  });

  it('catches a live enemy beam sweeping across a stationary ship', () => {
    const angle = Math.PI / 8;
    const { world, health } = endlessWorldAt(640, 360);
    const hullBefore = health.hull;
    const owner = spawnEnemyOfType(world, 'beamShooter.teal', false);
    owner.pos = { x: 640 - 100 * Math.cos(angle), y: 360 - 100 * Math.sin(angle) };
    const beam = spawnBeam(world, {
      kind: 'enemy', owner: owner.id, ownerIsBoss: false,
      origin: owner.pos, angle: 0, length: 200, width: 8, hitWidth: 12,
      telegraph: 0, active: 0.2, sweep: Math.PI / 2,
    });

    projectileSystem.update(world, 0.1);
    collisionSystem.update(world, 0.1);

    expect(beam.angle).toBeCloseTo(Math.PI / 4);
    expect(health.hull).toBeLessThan(hullBefore);
  });

  it('catches a rotating boss laser arm sweeping across a stationary ship', () => {
    const { world, health } = endlessWorldAt(640, 360);
    const hullBefore = health.hull;
    const boss = createBoss(world, bossDef(world.config, 'meteorCommander'), false, 0, 1);
    boss.pos = { x: 540, y: 260 };
    const beam = spawnBeam(world, {
      kind: 'rotLaser', owner: boss.id, ownerIsBoss: true,
      origin: boss.pos, angle: 0, length: 200, width: 10, hitWidth: 10,
      telegraph: 0, active: 2, spin: Math.PI / 2 / 0.1,
    });
    world.player.pos = { x: 540 + 100 / Math.SQRT2, y: 260 + 100 / Math.SQRT2 };
    world.player.prev = { ...world.player.pos };

    projectileSystem.update(world, 0.1);
    collisionSystem.update(world, 0.1);

    expect(beam.angle).toBeCloseTo(Math.PI / 2);
    expect(health.hull).toBeLessThan(hullBefore);
    expect(beam.dead).toBe(false);
  });

  it('catches a beam whose owner moves its origin across a stationary ship', () => {
    const { world, health } = endlessWorldAt(640, 360);
    const hullBefore = health.hull;
    const owner = spawnEnemyOfType(world, 'beamShooter.teal', false);
    owner.pos = { x: 540, y: 260 };
    const beam = spawnBeam(world, {
      kind: 'enemy', owner: owner.id, ownerIsBoss: false,
      origin: owner.pos, angle: 0, length: 200, width: 8, hitWidth: 12,
      telegraph: 0, active: 2,
    });
    owner.pos = { x: 540, y: 460 };

    projectileSystem.update(world, 0.1);
    collisionSystem.update(world, 0.1);

    expect(beam.prevOrigin).toEqual({ x: 540, y: 260 });
    expect(beam.origin).toEqual({ x: 540, y: 460 });
    expect(health.hull).toBeLessThan(hullBefore);
  });
  it('does not apply contact from the telegraph portion of a tick that becomes live later', () => {
    const { world, health } = endlessWorldAt(640, 360);
    const hullBefore = health.hull;
    const owner = spawnEnemyOfType(world, 'beamShooter.teal', false);
    owner.pos = { x: 540, y: 360 };
    const beam = spawnBeam(world, {
      kind: 'enemy', owner: owner.id, ownerIsBoss: false,
      origin: owner.pos, angle: 0, length: 200, width: 8, hitWidth: 12,
      telegraph: 0.2, active: 1,
    });
    beam.age = 0.19;
    beam.prevAge = 0.19;
    world.player.prev = { x: 640, y: 340 };
    world.player.pos = { x: 640, y: 460 };

    projectileSystem.update(world, 0.02);
    collisionSystem.update(world, 0.02);

    expect(beam.age).toBeCloseTo(0.21);
    expect(health.hull).toBe(hullBefore);
  });

  it('resolves the final active fraction before expiring a beam', () => {
    const { world, health } = endlessWorldAt(640, 360);
    const hullBefore = health.hull;
    const owner = spawnEnemyOfType(world, 'beamShooter.teal', false);
    owner.pos = { x: 540, y: 360 };
    const beam = spawnBeam(world, {
      kind: 'enemy', owner: owner.id, ownerIsBoss: false,
      origin: owner.pos, angle: 0, length: 200, width: 8, hitWidth: 12,
      telegraph: 0, active: 1,
    });
    beam.age = 0.99;
    beam.prevAge = 0.99;

    projectileSystem.update(world, 0.02);
    collisionSystem.update(world, 0.02);

    expect(beam.dead).toBe(false);
    expect(health.hull).toBeLessThan(hullBefore);
    const hullAfterActiveTick = health.hull;

    projectileSystem.update(world, 0.02);
    collisionSystem.update(world, 0.02);

    expect(beam.dead).toBe(true);
    expect(health.hull).toBe(hullAfterActiveTick);
  });


  it('keeps a boss Cosmic Ray attached to its owner and tracks smoothly through telegraph before owner death', () => {
    const world = newWorld();
    const boss = createBoss(world, bossDef(world.config, 'meteorCommander'), false, 0, 1);
    boss.pos = { x: 420, y: 240 };
    const beam = spawnBeam(world, {
      kind: 'cosmicRay',
      owner: boss.id,
      ownerIsBoss: true,
      origin: boss.pos,
      angle: 0,
      length: 420,
      width: 14,
      hitWidth: 18,
      telegraph: 0.5,
      active: 1.2,
      trackRate: 1,
    });
    world.player.pos = { x: boss.pos.x, y: boss.pos.y + 200 };

    boss.pos = { x: 450, y: 260 };
    projectileSystem.update(world, 0.1);

    expect(beam.prevOrigin).toEqual({ x: 420, y: 240 });
    expect(beam.origin).toEqual({ x: 450, y: 260 });
    expect(beam.prevAngle).toBe(0);
    expect(beam.angle).toBeCloseTo(0.1);
    expect(beam.age).toBeCloseTo(0.1);
    expect(beam.dead).toBe(false);

    boss.dead = true;
    projectileSystem.update(world, 0.1);
    expect(beam.dead).toBe(true);
  });

});
