/** Rare paths of damage and collisions: overlaps, shared limits and boss contact. */
import { describe, expect, it } from 'vitest';
import { bossDef } from '../../js/modules/config/game-config.ts';
import { createBoss } from '../../js/modules/bosses/boss-system.ts';
import { collisionSystem } from '../../js/modules/combat/collision-system.ts';
import { killEnemy, resolvePlayerHit } from '../../js/modules/combat/damage.ts';
import { canUpgradeHull, canUpgradeShield, upgradeHull, upgradeShield } from '../../js/modules/combat/health-pool.ts';
import { spawnBeam, spawnHazard, spawnProjectile } from '../../js/modules/combat/spawn.ts';
import { distance } from '../../js/modules/core/vec2.ts';
import { fitComponents, raiseComponent } from '../../js/modules/endless/components.ts';
import { takeDamage } from '../../js/modules/endless/endless-damage.ts';
import { spawnEnemyOfType } from '../../js/modules/enemies/director.ts';
import { grantReward } from '../../js/modules/powerups/powerup-system.ts';
import type { GameMode, HazardShape, World } from '../../js/modules/world/types.ts';
import { newWorld } from '../helpers/world.ts';
import { logRecords } from '../setup.ts';

const DT = 1 / 60;

function activeWorld(mode: GameMode = 'campaign'): World {
  const w = newWorld({ mode });
  w.flow.phase = 'active';
  w.player.invulnerable = 0;
  w.enemies.length = 0;
  w.collectables.length = 0;
  w.player.pos = { x: 640, y: 360 };
  w.player.prev = { x: 640, y: 360 };
  return w;
}

function poolOf(w: World): NonNullable<World['player']['health']> {
  if (w.player.health === null) throw new Error('no health pool');
  return w.player.health;
}

describe('hits at the edges', () => {
  it('counts a kill once, however many hits land on the enemy', () => {
    const w = activeWorld();
    const enemy = spawnEnemyOfType(w, 'rammer.teal', false);
    killEnemy(w, enemy, 'starBlaster');
    const score = w.run.score;
    killEnemy(w, enemy, 'starPower');
    expect(score).toBeGreaterThan(0);
    expect(w.run.score).toBe(score);
  });

  it('pushes an enemy off a shielded ship even when both share one point', () => {
    const w = activeWorld();
    grantReward(w, 'shield');
    w.powers.shield.status = 'active';
    const enemy = spawnEnemyOfType(w, 'rammer.teal', false);
    enemy.pos = { ...w.player.pos };
    expect(resolvePlayerHit(w, 'contact', enemy)).toBe('absorbed');
    expect(distance(enemy.pos, w.player.pos)).toBeCloseTo(w.config.rules.powerups.shield.knockback, 5);
  });

  it('stops spawning enemy shots at the cap and reports it', () => {
    const w = activeWorld();
    const spec = { kind: 'burst', pos: { x: 0, y: 0 }, angle: 0, speed: 0, fromBoss: false } as const;
    const cap = w.config.rules.director.enemyProjectileCap;
    for (let i = 0; i < cap; i++) expect(spawnProjectile(w, spec)).not.toBeNull();
    expect(spawnProjectile(w, spec)).toBeNull();
    expect(w.projectiles).toHaveLength(cap);
    expect(logRecords.map((r) => r.event)).toEqual(['projectile.capReached']);
  });

  it('deals no pool damage to a campaign ship', () => {
    const w = activeWorld();
    expect(takeDamage(w, 'beam', 50)).toBe('ignored');
    expect(w.player.lives).toBe(3);
  });
});

describe('hazards and beams that did not advance', () => {
  it('hurt nobody on a tick in which their age stood still', () => {
    const w = activeWorld('endless');
    const pool = poolOf(w);
    const before = { hull: pool.hull, shield: pool.shield };
    spawnHazard(w, { kind: 'sweep', owner: 0, shape: { type: 'circle', x: 640, y: 360, r: 40 }, telegraph: 0, active: 1 });
    spawnBeam(w, { kind: 'enemy', owner: 0, ownerIsBoss: false, origin: { x: 500, y: 360 }, angle: 0, length: 400, width: 10, hitWidth: 10, telegraph: 0, active: 1 });
    collisionSystem.update(w, DT);
    expect({ hull: pool.hull, shield: pool.shield }).toEqual(before);
  });

  it('use the current shape when a hazard changes its kind of shape', () => {
    const at: Record<HazardShape['type'], HazardShape> = {
      circle: { type: 'circle', x: 640, y: 360, r: 20 },
      rect: { type: 'rect', x: 620, y: 340, w: 40, h: 40 },
      band: { type: 'band', y: 350, h: 20, gapX: 0, gapW: 0 },
    };
    const away: Record<HazardShape['type'], HazardShape> = {
      circle: { type: 'circle', x: 60, y: 60, r: 5 },
      rect: { type: 'rect', x: 40, y: 40, w: 10, h: 10 },
      band: { type: 'band', y: 40, h: 5, gapX: 0, gapW: 0 },
    };
    const pairs = [['circle', 'rect'], ['rect', 'band'], ['band', 'circle']] as const;
    for (const [from, to] of pairs) {
      for (const [now, hurts] of [[at, true], [away, false]] as const) {
        const w = activeWorld();
        const other = now === at ? away : at;
        const hazard = spawnHazard(w, { kind: 'sweep', owner: 0, shape: now[to], telegraph: 0, active: 1 });
        hazard.prevShape = other[from];
        hazard.prevAge = 0;
        hazard.age = DT;
        collisionSystem.update(w, DT);
        expect(w.player.lives, `${from} to ${to}`).toBe(hurts ? 2 : 3);
      }
    }
  });
});

describe('boss contact', () => {
  function onBoss(mode: GameMode): { w: World; boss: World['bosses'][number] } {
    const w = activeWorld(mode);
    const boss = createBoss(w, bossDef(w.config, 'meteorCommander'), false, 0, 1);
    boss.pos = { ...w.player.pos };
    boss.move.fade = 0;
    boss.transition = 0;
    w.bosses.push(boss);
    return { w, boss };
  }

  it('spends campaign Star Power on one blow and throws the ship clear', () => {
    const { w, boss } = onBoss('campaign');
    w.player.starPower = 5;
    collisionSystem.update(w, DT);
    expect(boss.hp).toBeLessThan(boss.maxHp);
    expect(w.player.starPower).toBe(0);
    expect(w.player.lives).toBe(3);
    expect(distance(boss.pos, w.player.pos)).toBeGreaterThan(0);
  });

  it('leaves Star Power running in Endless Mode, where its aura does the damage', () => {
    const { w, boss } = onBoss('endless');
    const hull = poolOf(w).hull;
    w.player.starPower = 5;
    collisionSystem.update(w, DT);
    expect(w.player.starPower).toBe(5);
    expect(boss.hp).toBe(boss.maxHp);
    expect(poolOf(w).hull).toBe(hull);
  });
});

describe('ship upgrades', () => {
  it('offers hull and shield upgrades until each reaches its maximum', () => {
    const w = activeWorld('endless');
    const pool = poolOf(w);
    const rules = w.config.endless;
    for (let i = 0; i < 1000 && canUpgradeHull(pool, rules); i++) upgradeHull(pool, rules);
    for (let i = 0; i < 1000 && canUpgradeShield(pool, rules); i++) upgradeShield(pool, rules);
    expect(pool).toMatchObject({ hullMax: rules.hull.max, shieldMax: rules.shield.max, shieldRegen: rules.shield.maxRegen });
  });

  it('fits a larger hull with its new plating, and never shrinks one', () => {
    const w = activeWorld('endless');
    const pool = poolOf(w);
    const { hull, hullMax } = pool;
    pool.hull -= 5;
    w.run.components.structuralIntegrity = 1;
    fitComponents(w);
    expect(pool.hullMax).toBeGreaterThan(hullMax);
    expect(pool.hullMax - pool.hull).toBe(hullMax - hull + 5);
    const fitted = { ...pool };
    fitComponents(w);
    expect(pool).toEqual(fitted);
  });

  it('raises a component without a health pool, and refuses one at its maximum', () => {
    const w = activeWorld();
    fitComponents(w);
    expect(raiseComponent(w, 'structuralIntegrity')).toBe(true);
    expect(w.player.health).toBeNull();
    w.run.components.structuralIntegrity = w.config.endless.components.structuralIntegrity.steps;
    expect(raiseComponent(w, 'structuralIntegrity')).toBe(false);
  });
});
