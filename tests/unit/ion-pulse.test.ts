import { describe, expect, it } from 'vitest';
import { createBoss } from '../../js/modules/bosses/boss-system.ts';
import { bossDamageAmount, damageBoss } from '../../js/modules/combat/damage.ts';
import { spawnProjectile } from '../../js/modules/combat/spawn.ts';
import { bossDef } from '../../js/modules/config/game-config.ts';
import { STEP } from '../../js/modules/core/game-loop.ts';
import { createEnemy } from '../../js/modules/enemies/enemy-factory.ts';
import { ionPulseStats } from '../../js/modules/powerups/power-stats.ts';
import { grantReward, powerupSystem } from '../../js/modules/powerups/powerup-system.ts';
import { stepWorld } from '../../js/modules/simulation/simulation.ts';
import { NO_INPUT, type ProjectileKind, type World } from '../../js/modules/world/types.ts';
import { newWorld } from '../helpers/world.ts';

function campaignWorld(): World {
  const world = newWorld({ startLevel: 70 });
  world.flow.phase = 'active';
  world.player.invulnerable = 0;
  world.enemies.length = 0;
  grantReward(world, 'ionPulse');
  return world;
}

function endlessWorld(): World {
  const world = newWorld({ mode: 'endless' });
  world.flow.phase = 'active';
  world.player.invulnerable = 0;
  world.enemies.length = 0;
  return world;
}

function enemyAt(world: World, x: number, y: number) {
  const def = world.config.enemiesByIndex[0];
  if (def === undefined) throw new Error('no enemy definitions');
  const enemy = createEnemy(world, def, { x, y }, world.run.plan.scaling, false);
  enemy.spawning = 0;
  enemy.hp = 1000;
  return enemy;
}

describe('Ion Pulse runtime', () => {
  it('captures a fixed arena-space origin when activated', () => {
    const world = campaignWorld();
    const origin = { ...world.player.pos };
    world.input = { ...NO_INPUT, ionPressed: true };
    powerupSystem.update(world, STEP);

    expect(world.powers.ring?.origin).toEqual(origin);
    const enemy = enemyAt(world, origin.x + 40, origin.y);
    const ring = world.powers.ring;
    if (ring === null) throw new Error('expected the activated Ion Pulse ring');
    ring.radius = 50;
    ring.maxRadius = 100;
    ring.age = 0.5;
    ring.expand = 1;
    ring.damage = 20;
    ring.push = 0;
    world.player.pos = { x: origin.x + 500, y: origin.y + 40 };
    world.input = NO_INPUT;
    powerupSystem.update(world, 0.01);

    expect(world.powers.ring?.origin).toEqual(origin);
    expect(enemy.hp).toBe(980);
  });

  it('clears every enemy projectile kind reached by the expanding ring', () => {
    const world = campaignWorld();
    const kinds: readonly ProjectileKind[] = ['burst', 'meteor', 'bigMeteor', 'skull', 'missile'];
    for (const [index, kind] of kinds.entries()) {
      spawnProjectile(world, {
        kind,
        pos: { x: world.player.pos.x + 40 + index, y: world.player.pos.y },
        angle: 0,
        speed: 0,
        fromBoss: index % 2 === 0,
      });
    }
    world.powers.ring = {
      origin: { ...world.player.pos },
      radius: 50,
      maxRadius: 100,
      age: 0.5,
      pulseId: 1,
      expand: 1,
      damage: 0,
      push: 0,
      secondary: false,
    };

    powerupSystem.update(world, 0.01);

    expect(world.projectiles.every((projectile) => projectile.dead)).toBe(true);
  });

  it('damages a regular enemy once per pulse and applies its outward push once', () => {
    const world = endlessWorld();
    const enemy = enemyAt(world, world.player.pos.x + 100, world.player.pos.y);
    world.powers.ring = {
      origin: { ...world.player.pos },
      radius: 150,
      maxRadius: 300,
      age: 0.5,
      pulseId: 7,
      expand: 1,
      damage: 20,
      push: 60,
      secondary: false,
    };

    powerupSystem.update(world, 0.01);
    const afterFirstHit = enemy.hp;
    const afterFirstPush = enemy.pos.x;
    powerupSystem.update(world, 0.01);

    expect(afterFirstHit).toBe(980);
    expect(enemy.hp).toBe(afterFirstHit);
    expect(afterFirstPush).toBeCloseTo(world.player.pos.x + 160, 6);
    expect(enemy.pos.x).toBe(afterFirstPush);
  });

  it('does not apply the boss vulnerability multiplier twice to fixed-source damage', () => {
    const world = newWorld({ startLevel: 15 });
    const boss = world.bosses[0];
    if (boss === undefined) throw new Error('expected the level-15 boss');
    boss.vulnerable = 1;
    const expected = bossDamageAmount(world, boss, 'ionPulse');
    const before = boss.hp;

    expect(damageBoss(world, boss, 'ionPulse')).toBe(expected);
    expect(before - boss.hp).toBe(expected);
  });

  it('applies the boss vulnerability multiplier to Endless Ion Pulse damage', () => {
    const world = endlessWorld();
    const boss = createBoss(world, bossDef(world.config, 'meteorCommander'), true, 0, 1);
    boss.pos = { ...world.player.pos };
    boss.vulnerable = 1;
    const before = boss.hp;
    world.powers.ring = {
      origin: { ...world.player.pos },
      radius: 0,
      maxRadius: 300,
      age: 0,
      pulseId: 8,
      expand: 1,
      damage: 20,
      push: 0,
      secondary: false,
    };

    powerupSystem.update(world, 0.01);
    const afterFirstHit = boss.hp;
    const firstPushDistance = Math.hypot(boss.pos.x - world.player.pos.x, boss.pos.y - world.player.pos.y);
    const firstRingRadius = world.powers.ring?.radius ?? 0;
    powerupSystem.update(world, 0.01);

    expect(before - afterFirstHit).toBe(20 * world.config.rules.bossRules.vulnerableMultiplier);
    expect(boss.hp).toBe(afterFirstHit);
    expect(firstPushDistance).toBeGreaterThan(firstRingRadius + boss.def.size / 2);
  });

  it('clears a projectile after its movement and before same-tick player contact', () => {
    const world = campaignWorld();
    const lives = world.player.lives;
    spawnProjectile(world, {
      kind: 'burst',
      pos: { x: world.player.pos.x + 20, y: world.player.pos.y },
      angle: Math.PI,
      speed: 1200,
      fromBoss: false,
    });

    stepWorld(world, { ...NO_INPUT, ionPressed: true }, STEP);

    expect(world.projectiles).toHaveLength(0);
    expect(world.player.lives).toBe(lives);
  });

  it('fires the secondary pulse after the full delay with the same radius and expansion and half damage/push', () => {
    const world = endlessWorld();
    world.run.mastery.counters.ionPulses = world.config.arsenal.ionPulse.stats.damage.milestone;
    world.powers.ionPulse.status = 'ready';
    world.input = { ...NO_INPUT, ionPressed: true };
    powerupSystem.update(world, 0.01);
    world.input = NO_INPUT;

    const primaryUses = world.run.mastery.counters.ionPulses;
    expect(world.powers.ring?.secondary).toBe(false);

    let primaryElapsed = 0;
    while (world.powers.ring !== null && primaryElapsed < 1) {
      powerupSystem.update(world, 0.01);
      primaryElapsed += 0.01;
    }
    expect(world.powers.ring).toBeNull();
    expect(world.powers.secondaryIn).toBeCloseTo(world.config.arsenal.ionPulse.secondary.delay, 6);

    let echoWait = 0;
    while (world.powers.ring === null && echoWait < 0.3) {
      powerupSystem.update(world, 0.01);
      echoWait += 0.01;
    }

    const echo = world.powers.ring;
    if (echo === null) throw new Error('expected the secondary Ion Pulse ring');
    const stats = ionPulseStats(world);
    expect(echo.secondary).toBe(true);
    expect(echoWait).toBeGreaterThanOrEqual(world.config.arsenal.ionPulse.secondary.delay - 0.01);
    expect(echo.maxRadius).toBe(stats.radius);
    expect(echo.expand).toBe(stats.expandTime);
    expect(echo.damage).toBeCloseTo(stats.damage * world.config.arsenal.ionPulse.secondary.share, 8);
    expect(echo.push).toBeCloseTo(stats.push * world.config.arsenal.ionPulse.secondary.share, 8);
    expect(world.run.mastery.counters.ionPulses).toBe(primaryUses);
  });
});
