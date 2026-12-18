import { describe, expect, it } from 'vitest';
import { collisionSystem } from '../../js/modules/combat/collision-system.ts';
import { spawnBeam } from '../../js/modules/combat/spawn.ts';
import { newWorld } from '../helpers/world.ts';

describe('enemy beam collision', () => {
  it('catches a ship that crosses a live beam between simulation ticks', () => {
    const world = newWorld({ mode: 'endless' });
    world.flow.phase = 'active';
    world.player.invulnerable = 0;
    const health = world.player.health;
    if (health === null) throw new Error('Endless world has no health pool');
    health.contactGrace = 0;
    const hullBefore = health.hull;
    const centre = { ...world.player.pos };
    world.player.prev = { x: centre.x, y: centre.y - 100 };
    world.player.pos = { x: centre.x, y: centre.y + 100 };

    const owner = world.enemies[0];
    const beam = spawnBeam(world, {
      kind: 'enemy',
      owner: owner?.id ?? 0,
      ownerIsBoss: false,
      origin: { x: centre.x - 100, y: centre.y },
      angle: 0,
      length: 200,
      width: 8,
      hitWidth: 12,
      telegraph: 0.2,
      active: 1,
    });
    beam.age = beam.telegraph;

    // The final ship position is clear of the beam; only the swept path crosses it.
    collisionSystem.update(world, 0.02);

    expect(health.hull).toBeLessThan(hullBefore);
    expect(beam.dead).toBe(false);
  });
});
