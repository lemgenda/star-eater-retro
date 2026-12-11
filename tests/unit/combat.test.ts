import { describe, expect, it } from 'vitest';
import { bossDef } from '../../js/modules/config/game-config.ts';
import { bossHp, createBoss, pickAttack } from '../../js/modules/bosses/boss-system.ts';
import { collect, spawnCollectable } from '../../js/modules/collectables/collectable-effects.ts';
import { updatePurpleWaves } from '../../js/modules/collectables/purple-wave.ts';
import { bossDamageAmount, damageBoss, resolvePlayerHit } from '../../js/modules/combat/damage.ts';
import { spawnBeam, spawnProjectile } from '../../js/modules/combat/spawn.ts';
import { Rng } from '../../js/modules/core/rng.ts';
import { spawnEnemyOfType } from '../../js/modules/enemies/director.ts';
import { ionStats } from '../../js/modules/powerups/power-stats.ts';
import { grantReward, shieldStats } from '../../js/modules/powerups/powerup-system.ts';
import { NO_INPUT, type BeamKind } from '../../js/modules/world/types.ts';
import { newWorld, run } from '../helpers/world.ts';

function activeWorld(): ReturnType<typeof newWorld> {
  const w = newWorld();
  w.flow.phase = 'active';
  w.player.invulnerable = 0;
  return w;
}

describe('damage priority (spec 8.7)', () => {
  it('Star Power kills the touching enemy first', () => {
    const w = activeWorld();
    const enemy = spawnEnemyOfType(w, 'rammer.teal', false);
    w.player.starPower = 5;
    expect(resolvePlayerHit(w, 'contact', enemy)).toBe('killedEnemy');
    expect(enemy.dead).toBe(true);
    expect(resolvePlayerHit(w, 'projectile', null)).toBe('ignored');
    expect(w.player.lives).toBe(3);
  });

  it('an active Shield absorbs and freezes the enemy', () => {
    const w = activeWorld();
    grantReward(w, 'shield');
    w.powers.shield.status = 'active';
    const enemy = spawnEnemyOfType(w, 'rammer.teal', false);
    expect(resolvePlayerHit(w, 'contact', enemy)).toBe('absorbed');
    expect(enemy.frozen).toBe(shieldStats(w).freeze);
    expect(w.player.lives).toBe(3);
  });

  it('invulnerability ignores hits, otherwise a life is lost', () => {
    const w = activeWorld();
    w.player.invulnerable = 1;
    expect(resolvePlayerHit(w, 'beam', null)).toBe('invulnerable');
    w.player.invulnerable = 0;
    expect(resolvePlayerHit(w, 'beam', null)).toBe('lifeLost');
    expect(w.player.lives).toBe(2);
    expect(w.player.invulnerable).toBe(w.config.rules.player.invulnerability);
  });

  it('the mercy rule clears projectiles near the player', () => {
    const w = activeWorld();
    const near = { ...w.player.pos };
    const far = { x: near.x + 500, y: near.y };
    for (const pos of [near, far]) spawnProjectile(w, { kind: 'burst', pos, angle: 0, speed: 0, fromBoss: false });
    resolvePlayerHit(w, 'projectile', null);
    expect(w.projectiles.map((p) => p.dead)).toEqual([true, false]);
  });
});

describe('beam discharge (spec 5.3)', () => {
  function beamOnPlayer(kind: BeamKind): { w: ReturnType<typeof activeWorld>; dead: () => boolean } {
    const w = activeWorld();
    w.enemies.length = 0;
    const owner = spawnEnemyOfType(w, 'beamShooter.teal', false);
    owner.pos = { x: w.player.pos.x - 200, y: w.player.pos.y };
    const beam = spawnBeam(w, {
      kind,
      owner: owner.id,
      ownerIsBoss: false,
      origin: owner.pos,
      angle: 0,
      length: 400,
      width: 6,
      hitWidth: 10,
      telegraph: 0,
      active: 3,
    });
    return { w, dead: () => beam.dead };
  }

  it('ends an enemy beam that costs a life', () => {
    const { w, dead } = beamOnPlayer('enemy');
    run(w, 1 / 30);
    expect(w.player.lives).toBe(2);
    expect(dead()).toBe(true);
  });

  it('keeps a rotating laser arm turning after a hit', () => {
    const { w, dead } = beamOnPlayer('rotLaser');
    run(w, 1 / 30);
    expect(w.player.lives).toBe(2);
    expect(dead()).toBe(false);
  });
});

describe('bosses', () => {
  it('scales mini-boss HP to whole bombs', () => {
    const w = newWorld();
    const machine = bossDef(w.config, 'theMachine');
    expect(bossHp(machine, false, 0.3)).toBe(1000);
    expect(bossHp(machine, true, 0.3) % machine.bombDamage).toBe(0);
  });

  it('keeps the number of hits per kill after the HP scale of 10', () => {
    const w = newWorld();
    for (const enemy of w.config.enemiesByIndex) expect([10, 20, 30]).toContain(enemy.hp);
    const bombs = w.config.bossOrder.map((b) => Math.ceil(b.hp / b.bombDamage));
    expect(bombs).toEqual([20, 50, 50, 67, 100]);
    const mini = w.config.bossOrder.map((b) => bossHp(b, true, 0.3) / b.bombDamage);
    expect(mini).toEqual([6, 15, 15, 20, 30]);
    expect(w.config.rules.powerups.ionPulse.base.damage).toBe(10);
    expect(w.config.rules.powerups.ionPulse.extended.damage).toBe(20);
  });

  it('doubles damage while vulnerable', () => {
    const w = newWorld({ startLevel: 15 });
    const boss = w.bosses[0];
    if (boss === undefined) throw new Error('expected a boss on level 15');
    const normal = bossDamageAmount(w, boss, 'ionPulse');
    boss.vulnerable = 1;
    expect(bossDamageAmount(w, boss, 'ionPulse')).toBe(normal * w.config.rules.bossRules.vulnerableMultiplier);
    boss.transition = 1;
    expect(damageBoss(w, boss, 'bomb')).toBe(0);
  });

  it('never picks the same attack three times in a row', () => {
    const w = newWorld();
    const boss = createBoss(w, bossDef(w.config, 'meteorCommander'), false, 0, 1);
    const phase = boss.def.phases[0];
    const rng = new Rng(11);
    for (let i = 0; i < 300; i++) {
      const pick = pickAttack(rng, boss, phase.attacks);
      if (pick === null) continue;
      boss.history.push(pick.attack);
      const last3 = boss.history.slice(-3);
      if (last3.length === 3) expect(new Set(last3).size).toBeGreaterThan(1);
    }
  });

  it('a bomb pickup damages the boss by its bomb damage', () => {
    const w = newWorld({ startLevel: 45 });
    const boss = w.bosses[0];
    if (boss === undefined) throw new Error('expected a boss on level 45');
    const item = spawnCollectable(w, 'azureBomb', w.player.pos);
    collect(w, item);
    expect(boss.maxHp - boss.hp).toBe(boss.def.bombDamage);
  });
});

describe('collectables', () => {
  it('a Gold Star advances the level goal and scores', () => {
    const w = activeWorld();
    collect(w, spawnCollectable(w, 'goldStar', w.player.pos));
    expect(w.run.progress).toBe(1);
    expect(w.run.score).toBe(w.config.rules.scoring.goldStar);
  });

  it('a Red Rocket adds a life up to the cap of 9', () => {
    const w = activeWorld();
    w.player.lives = 8;
    collect(w, spawnCollectable(w, 'redRocket', w.player.pos));
    collect(w, spawnCollectable(w, 'redRocket', w.player.pos));
    expect(w.player.lives).toBe(9);
  });

  it('a Purple Star wave destroys enemies as its front reaches them', () => {
    const w = activeWorld();
    const near = spawnEnemyOfType(w, 'rammer.teal', false);
    const far = spawnEnemyOfType(w, 'rammer.teal', false);
    near.spawning = 0;
    far.spawning = 0;
    near.pos = { x: 200, y: 360 };
    far.pos = { x: 1200, y: 360 };
    const origin = { x: 100, y: 360 };
    collect(w, spawnCollectable(w, 'purpleStar', origin));
    expect(w.director.respawnPause).toBeGreaterThan(0);
    expect(near.dead || far.dead).toBe(false);
    const speed = w.config.rules.powerups.purple.waveSpeed;
    updatePurpleWaves(w, 150 / speed);
    expect(near.dead).toBe(true);
    expect(far.dead).toBe(false);
    updatePurpleWaves(w, 1200 / speed);
    expect(far.dead).toBe(true);
    expect(w.purpleWaves).toHaveLength(0);
  });

  it('a Green Star freezes enemies', () => {
    const w = activeWorld();
    collect(w, spawnCollectable(w, 'greenStar', w.player.pos));
    expect(w.freeze).toBe(w.config.rules.powerups.freeze.duration);
  });
});

describe('power-ups', () => {
  it('stay locked until their boss reward', () => {
    const w = activeWorld();
    expect(w.powers.shield.status).toBe('locked');
    run(w, 0.1, () => ({ ...NO_INPUT, shieldPressed: true }));
    expect(w.powers.shield.status).toBe('locked');
  });

  it('cycle Ready, Active, Cooldown, Ready with an input buffer', () => {
    const w = activeWorld();
    grantReward(w, 'shield');
    w.flow.phase = 'active';
    run(w, 1 / 60, () => ({ ...NO_INPUT, shieldPressed: true }));
    expect(w.powers.shield.status).toBe('active');
    const stats = shieldStats(w);
    w.powers.shield.remaining = 0.001;
    run(w, 1 / 60);
    expect(w.powers.shield.status).toBe('cooldown');
    expect(w.powers.shield.remaining).toBeCloseTo(stats.cooldown, 0);
  });

  it('the extended reward upgrades both powers', () => {
    const w = activeWorld();
    const base = ionStats(w).radius;
    grantReward(w, 'extendedPower');
    expect(ionStats(w).radius).toBeGreaterThan(base);
    expect(shieldStats(w).duration).toBeGreaterThan(w.config.rules.powerups.shield.base.duration);
  });
});
