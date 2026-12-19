import { describe, expect, it } from 'vitest';
import { bossSystem, createBoss } from '../../js/modules/bosses/boss-system.ts';
import { projectileSystem } from '../../js/modules/combat/projectile-system.ts';
import { spawnHazard, spawnProjectile } from '../../js/modules/combat/spawn.ts';
import { STEP } from '../../js/modules/core/game-loop.ts';
import { stepWorld } from '../../js/modules/simulation/simulation.ts';
import { NO_INPUT } from '../../js/modules/world/types.ts';
import { newWorld, run } from '../helpers/world.ts';

function bossWorld() {
  const world = newWorld();
  world.flow.phase = 'bossFight';
  const def = world.config.bossOrder[0];
  if (def === undefined) throw new Error('first boss definition is missing');
  const boss = createBoss(world, def, false, 0, 1);
  return { world, boss };
}

describe('boss Freeze runtime parity', () => {
  it('keeps boss movement and attack-scheduler time at 50 percent', () => {
    const { world, boss } = bossWorld();
    const startX = boss.pos.x;
    boss.cooldown = 0.25;
    world.bossSlow = 3;

    bossSystem.update(world, 0.2);

    expect(boss.pos.x - startX).toBeCloseTo(7);
    expect(boss.cooldown).toBeCloseTo(0.15);
  });


  it('preserves an in-progress boss attack and advances its scheduler at 50 percent', () => {
    const { world, boss } = bossWorld();
    boss.cooldown = 0;
    bossSystem.update(world, 0.01);
    const running = boss.running;
    if (running === null) throw new Error('boss attack did not start');

    const startTimer = running.timer;
    world.bossSlow = 3;
    bossSystem.update(world, 0.2);

    expect(boss.running).toBe(running);
    expect(running.timer - startTimer).toBeCloseTo(0.1);
  });

  it('slows boss-owned Black Hole pull force along with its age', () => {
    const { world, boss } = bossWorld();
    const center = { x: world.config.rules.arena.width / 2, y: world.config.rules.arena.height * 0.55 };
    world.player.pos = { x: center.x + 100, y: center.y };
    world.bossSlow = 3;
    const hazard = spawnHazard(world, {
      kind: 'blackHole',
      owner: boss.id,
      shape: { type: 'circle', ...center, r: 200 },
      telegraph: 0,
      active: 5,
      pull: 100,
    });

    projectileSystem.update(world, 0.1);

    expect(hazard.age).toBeCloseTo(0.05);
    expect(world.player.pos.x).toBeCloseTo(center.x + 97.5);
  });

  it('slows boss attack-linked eye lifetimes', () => {
    const { world, boss } = bossWorld();
    world.bossSlow = 3;
    world.eyes.push({
      id: 9001,
      boss: boss.id,
      pos: { ...boss.pos },
      life: 1,
      dead: false,
    });

    bossSystem.update(world, 0.2);

    expect(world.eyes[0]?.life).toBeCloseTo(0.9);
  });

  it('applies Freeze for the complete configured duration, including its final simulation tick', () => {
    const { world, boss } = bossWorld();
    const projectile = spawnProjectile(world, {
      kind: 'missile',
      pos: { x: 200, y: 200 },
      angle: 0,
      speed: 200,
      fromBoss: true,
    });
    if (projectile === null) throw new Error('boss projectile spawn was rejected');

    world.freeze = 0.5;
    world.bossSlow = 0.5;
    run(world, 0.5);

    expect(world.freeze).toBe(0);
    expect(world.bossSlow).toBe(0);
    expect(projectile.age).toBe(0);
    expect(projectile.life).toBe(8);
    expect(projectile.pos).toEqual({ x: 200, y: 200 });
    expect(boss.pos.x).toBeGreaterThan(0);

    stepWorld(world, NO_INPUT, STEP);

    expect(projectile.age).toBeCloseTo(STEP);
    expect(projectile.pos.x).toBeGreaterThan(200);
  });
});
